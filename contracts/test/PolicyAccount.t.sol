// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;
import "../src/NwetaPolicyAccount.sol";
interface VmPolicy {function prank(address) external;function warp(uint256) external;}
contract TestPolicyToken {
    mapping(address=>uint256) public balanceOf;
    bool private skipTransfer;
    function setSkipTransfer(bool enabled) external {skipTransfer=enabled;}
    function mint(address a,uint256 n) external {balanceOf[a]+=n;}
    function transfer(address a,uint256 n) external returns(bool){if(skipTransfer)return true;require(balanceOf[msg.sender]>=n);balanceOf[msg.sender]-=n;balanceOf[a]+=n;return true;}
}
// Mock processor implements the expected math independently, not evidence of actual TapeOut execution.
contract TestPolicyCPU {
    bool public bad;
    bool public unavailable;
    bool public oversizedMetadata;
    uint8 public rootMutation;
    function setRootMutation(uint8 x) external {rootMutation=x;}
    function setBad(bool x) external {bad=x;}
    function setUnavailable(bool x) external {unavailable=x;}
    function setOversizedMetadata(bool x) external {oversizedMetadata=x;}
    function isCPU(address a) external view returns(bool){return a==address(this);}
    function circuitInfo(uint256 id) external pure returns(uint32,uint32,uint32,uint32){
        if(id==6)return(96,1,0,444);
        if(id==7)return(64,1,0,157);
        if(id==8)return(197,2,1,790);
        if(id==9)return(2,1,0,1);
        if(id==10||id==13)return(26,2,0,116);if(id==11)return(96,1,0,469);if(id==12)return(197,2,1,813);
        if(id==1||id==2)return (96,1,0,1);if(id==3)return(76,1,0,1);if(id==4)return(2,1,1,1);return(197,1,1,1);
    }
    function ref(uint64 id,uint8 pins) private view returns(bytes memory){
        return abi.encodePacked(bytes1(0x02),address(this),id,pins,uint8(id==10?2:1),new bytes(uint256(pins)*3));
    }
    function netlist(uint256 id) external view returns(bytes memory){
        if(oversizedMetadata)return new bytes(24_001);
        if(id==8)return bytes.concat(ref(4,2),ref(6,96),ref(7,64),ref(7,64),ref(9,2));
        if(id==11)return bytes.concat(ref(10,26),ref(10,26),ref(10,26),ref(10,26));
        if(id==12)return bytes.concat(ref(4,2),ref(10,26),ref(10,26),ref(10,26),ref(10,26),ref(7,64),ref(7,64),ref(9,2));
        return hex"00000000000000";
    }
    function num(bytes memory b,uint256 off,uint256 n) public pure returns(uint256 v){for(uint256 i;i<n;i++)if(((uint8(b[(off+i)/8])>>((off+i)%8))&1)==1)v|=1<<i;}
    function eval(uint256 id,bytes calldata b) external view returns(bytes memory){
        require(!unavailable);
        bool yes;
        if(id==1||id==6||id==11)yes=num(b,0,32)+num(b,32,32)<=num(b,64,32);
        else if(id==2)yes=num(b,32,32)+num(b,64,32)<=num(b,0,32);
        else if(id==7)yes=num(b,0,32)<=num(b,32,32);
        else yes=num(b,0,32)<=num(b,32,32)||num(b,64,8)>=1;
        return abi.encodePacked(yes!=bad?bytes1(0x01):bytes1(0));
    }
    function step(uint256 id,bytes calldata prior,bytes calldata b) external view returns(bytes memory,bytes memory){
        bool locked;bool yes;
        if(id==4){locked=num(b,0,1)==1||(prior[0]==0x01&&num(b,1,1)==0);yes=!locked;}
        else {locked=num(b,195,1)==1||prior[0]==0x01;
            yes=!locked&&num(b,0,32)+num(b,32,32)<=num(b,64,32)&&num(b,96,1)==1&&num(b,97,32)>=num(b,129,32)&&num(b,97,32)<=num(b,161,32)&&(num(b,193,1)==0||num(b,194,1)==1);}
        uint8 out=yes!=bad?1:0;
        uint8 next=locked?1:0;
        if(id==8||id==12){
            out|=locked?0:2;
            if(rootMutation==1)out^=1;
            if(rootMutation==2)out^=2;
            if(rootMutation==3)next^=1;
        }
        return(abi.encodePacked(next),abi.encodePacked(out));
    }
}
contract PolicyAccountTest {
    VmPolicy constant vm=VmPolicy(address(uint160(uint256(keccak256("hevm cheat code")))));
    address constant AGENT=address(0xA1);address constant APPROVER=address(0xB1);address constant PAYEE=address(0xC1);
    TestPolicyCPU cpu;TestPolicyToken token;NwetaPolicyAccount account;
    bytes32 constant TASK=keccak256("demo");
    function setUp() public {
        vm.warp(100000);
        cpu=new TestPolicyCPU();token=new TestPolicyToken();
        PolicyCircuit[5] memory circuits;
        for(uint32 i=0;i<5;i++){
            uint32[4] memory shape=[i<2?uint32(96):i==2?uint32(76):i==3?uint32(2):uint32(197),uint32(1),i>=3?uint32(1):uint32(0),uint32(1)];
            circuits[i]=new PolicyCircuit(address(cpu),address(cpu),i+1,keccak256(hex"00000000000000"),shape,new PolicyCircuit[](0));
        }
        account=new NwetaPolicyAccount(address(this),AGENT,APPROVER,address(token),NwetaPolicyAccount.Config(100,50,20,25,60,90000,200000),TASK,PAYEE,circuits);
        token.mint(address(account),200);
        bytes32 terms=account.terms();vm.prank(AGENT);account.accept(terms);
    }
    function intent(uint32 amount) private view returns(NwetaPolicyAccount.Intent memory){return NwetaPolicyAccount.Intent(PAYEE,amount,account.nonce(),uint64(block.timestamp+100),TASK);}
    function agentIntent(uint32 amount) private view returns(NwetaPolicyAccount.Intent memory){
        return NwetaPolicyAccount.Intent(PAYEE,amount,account.agentNonce(),uint64(block.timestamp+100),TASK);
    }
    function testFalseSettlementRollsBackDecision() public {
        token.setSkipTransfer(true);
        (bool success,)=address(account).call(abi.encodeCall(NwetaPolicyAccount.execute,(intent(10))));
        require(!success&&account.nonce()==0&&account.spent()==0&&token.balanceOf(PAYEE)==0);
        token.setSkipTransfer(false);
        require(account.execute(intent(10))&&token.balanceOf(PAYEE)==10);
    }
    function testHumanThenAgent() public {
        require(account.execute(intent(10)));
        NwetaPolicyAccount.Intent memory p=agentIntent(20);vm.prank(AGENT);require(account.execute(p));
        require(token.balanceOf(PAYEE)==30&&account.agentSpent()==20);
    }
    function _sharedAccount() private returns(NwetaPolicyAccount) {
        PolicyCircuit[] memory children=new PolicyCircuit[](5);
        PolicyCircuit[] memory empty=new PolicyCircuit[](0);
        children[0]=new PolicyCircuit(address(cpu),address(cpu),4,keccak256(cpu.netlist(4)),[uint32(2),1,1,1],empty);
        children[1]=new PolicyCircuit(address(cpu),address(cpu),6,keccak256(cpu.netlist(6)),[uint32(96),1,0,444],empty);
        children[2]=new PolicyCircuit(address(cpu),address(cpu),7,keccak256(cpu.netlist(7)),[uint32(64),1,0,157],empty);
        children[3]=children[2];
        children[4]=new PolicyCircuit(address(cpu),address(cpu),9,keccak256(cpu.netlist(9)),[uint32(2),1,0,1],empty);
        PolicyCircuit root=new PolicyCircuit(address(cpu),address(cpu),8,keccak256(cpu.netlist(8)),[uint32(197),2,1,790],children);
        return new NwetaPolicyAccount(address(this),AGENT,APPROVER,address(token),
            NwetaPolicyAccount.Config(100,50,20,25,60,90000,200000),TASK,PAYEE,
            [children[1],children[1],children[2],PolicyCircuit(address(0)),root]);
    }
    function testFuzzSharedDecisionConservesFundsAndIsolatesNonces(uint32 amount,bool approved) public {
        account=_sharedAccount();
        token.mint(address(account),62);
        bytes32 agreed=account.terms();
        vm.prank(AGENT);account.accept(agreed);
        amount=amount%121+1;
        NwetaPolicyAccount.Intent memory p=agentIntent(amount);
        if(approved){vm.prank(APPROVER);account.approve(p,AGENT);}
        bool paid=amount<=42&&(amount<=25||approved);
        vm.prank(AGENT);require(account.execute(p)==paid);
        require(account.nonce()==0&&account.agentNonce()==1&&account.brakeState()[0]==0);
        require(account.agentBrakeState()[0]==(amount>42?bytes1(0x01):bytes1(0)));
        require(token.balanceOf(PAYEE)==(paid?amount:0)&&token.balanceOf(address(account))+token.balanceOf(PAYEE)==62);
    }
    function _modularAccount(uint64 wrapperBlock) private returns(NwetaPolicyAccount) {
        PolicyCircuit[] memory empty=new PolicyCircuit[](0);
        PolicyCircuit blk=new PolicyCircuit(address(cpu),address(cpu),10,keccak256(cpu.netlist(10)),[uint32(26),2,0,116],empty);
        PolicyCircuit other=new PolicyCircuit(address(cpu),address(cpu),wrapperBlock,keccak256(cpu.netlist(wrapperBlock)),[uint32(26),2,0,116],empty);
        PolicyCircuit[] memory blocks=new PolicyCircuit[](4);
        for(uint256 i;i<4;i++)blocks[i]=wrapperBlock==10?blk:other;
        PolicyCircuit wrapper=new PolicyCircuit(address(cpu),address(cpu),11,keccak256(cpu.netlist(11)),[uint32(96),1,0,469],blocks);
        PolicyCircuit[] memory children=new PolicyCircuit[](8);
        children[0]=new PolicyCircuit(address(cpu),address(cpu),4,keccak256(cpu.netlist(4)),[uint32(2),1,1,1],empty);
        for(uint256 i=1;i<=4;i++)children[i]=blk;
        children[5]=new PolicyCircuit(address(cpu),address(cpu),7,keccak256(cpu.netlist(7)),[uint32(64),1,0,157],empty);
        children[6]=children[5];
        children[7]=new PolicyCircuit(address(cpu),address(cpu),9,keccak256(cpu.netlist(9)),[uint32(2),1,0,1],empty);
        PolicyCircuit root=new PolicyCircuit(address(cpu),address(cpu),12,keccak256(cpu.netlist(12)),[uint32(197),2,1,813],children);
        return new NwetaPolicyAccount(address(this),AGENT,APPROVER,address(token),
            NwetaPolicyAccount.Config(100,50,20,25,60,90000,200000),TASK,PAYEE,
            [wrapper,wrapper,children[5],PolicyCircuit(address(0)),root]);
    }
    function deployModular(uint64 wrapperBlock) external returns(NwetaPolicyAccount){return _modularAccount(wrapperBlock);}
    function testModularSumGraphSettlesAndBindsSharedBlocks() public {
        // The budget wrapper must use the same block descriptor as the root.
        (bool success,)=address(this).call(abi.encodeCall(this.deployModular,(13)));
        require(!success);
        account=_modularAccount(10);
        require(account.modularSum()&&account.sharedArithmetic());
        token.mint(address(account),62);
        bytes32 agreed=account.terms();
        vm.prank(AGENT);account.accept(agreed);
        require(account.execute(intent(10))&&token.balanceOf(PAYEE)==10);
        NwetaPolicyAccount.Intent memory p=agentIntent(43);
        vm.prank(AGENT);require(!account.execute(p));
        require(account.agentBrakeState()[0]==0x01&&account.brakeState()[0]==0);
        for(uint8 mutation=1;mutation<=3;mutation++){
            cpu.setRootMutation(mutation);
            (success,)=address(account).call(abi.encodeCall(account.execute,(intent(11))));
            require(!success&&account.nonce()==1);
        }
        cpu.setRootMutation(0);
        cpu.setOversizedMetadata(true);
        (success,)=address(account).call(abi.encodeCall(account.execute,(intent(11))));
        require(!success&&account.nonce()==1);
    }
    function testRepeatedChildStillMatchesEveryRefRecord() public {
        PolicyCircuit[] memory empty=new PolicyCircuit[](0);
        PolicyCircuit[] memory children=new PolicyCircuit[](5);
        children[0]=new PolicyCircuit(address(cpu),address(cpu),4,keccak256(cpu.netlist(4)),[uint32(2),1,1,1],empty);
        children[1]=new PolicyCircuit(address(cpu),address(cpu),6,keccak256(cpu.netlist(6)),[uint32(96),1,0,444],empty);
        children[2]=new PolicyCircuit(address(cpu),address(cpu),7,keccak256(cpu.netlist(7)),[uint32(64),1,0,157],empty);
        children[4]=new PolicyCircuit(address(cpu),address(cpu),9,keccak256(cpu.netlist(9)),[uint32(2),1,0,1],empty);
        // Verification reuse is keyed by descriptor address. A different descriptor in the
        // second comparator slot must still fail the REF record's ID and shape checks.
        children[3]=children[1];
        (bool success,)=address(this).call(abi.encodeCall(this.deployRoot,(children)));
        require(!success);
        children[3]=children[2];
        this.deployRoot(children);
    }
    function deployRoot(PolicyCircuit[] memory children) external returns(PolicyCircuit){
        return new PolicyCircuit(address(cpu),address(cpu),8,keccak256(cpu.netlist(8)),[uint32(197),2,1,790],children);
    }
    function testSharedAccountReverifiesOnEveryDecision() public {
        account=_sharedAccount();
        token.mint(address(account),62);
        require(account.execute(intent(10)));
        // A processor whose metadata changes after deployment fails the per-call root verification.
        cpu.setOversizedMetadata(true);
        (bool success,)=address(account).call(abi.encodeCall(account.execute,(intent(11))));
        require(!success&&account.nonce()==1&&token.balanceOf(PAYEE)==10);
        cpu.setOversizedMetadata(false);
        require(account.execute(intent(11))&&token.balanceOf(PAYEE)==21);
    }
    function testSharedRootRejectsEachIndependentMutation() public {
        account=_sharedAccount();
        token.mint(address(account),62);
        for(uint8 mutation=1;mutation<=3;mutation++){
            cpu.setRootMutation(mutation);
            (bool success,)=address(account).call(abi.encodeCall(account.execute,(intent(10))));
            require(!success&&account.nonce()==0&&token.balanceOf(PAYEE)==0);
        }
        cpu.setRootMutation(0);
        require(account.execute(intent(10)));
    }
    function testFuzzSharedStateMachineMatchesFinancialModel(uint256 seed) public {
        account=_sharedAccount();
        token.mint(address(account),170);
        bytes32 agreed=account.terms();
        vm.prank(AGENT);account.accept(agreed);
        uint256 balance=170;
        uint256 delegatedSpend;
        uint256 daySpend;
        uint64[2] memory nonces;
        bool[2] memory brakes;
        uint256[61][2] memory last;
        bool revoked;
        for(uint256 i;i<12;i++){
            uint256 choice=uint256(keccak256(abi.encode(seed,i)));
            uint256 side=choice%2;
            address actor=side==0?address(this):AGENT;
            uint256 operation=(choice>>1)%16;
            if(operation==0){
                account.revoke();revoked=true;
            }else if(operation==1&&!(side==1&&revoked)){
                if(side==0)account.resetBrake();
                else account.resetAgentBrake();
                brakes[side]=false;nonces[side]++;
            }else{
                uint32 amount=uint32((choice>>8)%60+1);
                bool approved=(choice>>16)&1==1;
                bool wrongTask=side==1&&(choice>>17)&1==1;
                NwetaPolicyAccount.Intent memory p=NwetaPolicyAccount.Intent(PAYEE,amount,nonces[side],
                    uint64(block.timestamp+300),wrongTask?bytes32(uint256(1)):TASK);
                if(operation==2||side==1&&revoked){
                    vm.prank(operation==2?address(0xCAFE):actor);
                    (bool success,)=address(account).call(abi.encodeCall(account.execute,(p)));
                    require(!success);
                }else{
                    if(approved){vm.prank(APPROVER);account.approve(p,actor);}
                    bool violation=amount>50||daySpend+amount>100||uint256(amount)+20>balance||
                        (side==1&&(wrongTask||delegatedSpend+amount>60));
                    brakes[side]=brakes[side]||violation;
                    bool repeated=last[side][amount]!=0&&block.timestamp<last[side][amount]+1 hours;
                    bool paid=!brakes[side]&&(approved||(!repeated&&amount<=25));
                    vm.prank(actor);require(account.execute(p)==paid);
                    nonces[side]++;
                    if(paid){
                        balance-=amount;daySpend+=amount;last[side][amount]=block.timestamp;
                        if(side==1)delegatedSpend+=amount;
                    }
                }
            }
            require(account.nonce()==nonces[0]&&account.agentNonce()==nonces[1]&&account.revoked()==revoked);
            require(account.brakeState()[0]==(brakes[0]?bytes1(0x01):bytes1(0)));
            require(account.agentBrakeState()[0]==(brakes[1]?bytes1(0x01):bytes1(0)));
            require(account.spent()==daySpend&&account.agentSpent()==delegatedSpend);
            require(token.balanceOf(address(account))==balance&&token.balanceOf(PAYEE)+balance==170);
        }
    }
    function testApprovalAndDenial() public {
        NwetaPolicyAccount.Intent memory p=agentIntent(30);
        vm.prank(AGENT);require(!account.execute(p));
        require(account.nonce()==0&&account.agentNonce()==1&&token.balanceOf(PAYEE)==0);
        p=agentIntent(30);vm.prank(APPROVER);account.approve(p,AGENT);
        vm.prank(AGENT);require(account.execute(p));
        require(token.balanceOf(PAYEE)==30);
    }
    function testBrakePersistsAndReset() public {
        require(!account.execute(intent(51)));require(keccak256(account.brakeState())==keccak256(hex"01"));
        require(!account.execute(intent(10)));account.resetBrake();require(account.execute(intent(10)));
    }
    function testRevokedAgentCannotPay() public {
        account.revoke();NwetaPolicyAccount.Intent memory p=intent(10);vm.prank(AGENT);(bool ok,)=address(account).call(abi.encodeCall(NwetaPolicyAccount.execute,(p)));require(!ok&&token.balanceOf(PAYEE)==0);
    }
    function testBadProcessorFailsClosed() public {
        cpu.setBad(true);
        (bool ok,)=address(account).call(abi.encodeCall(NwetaPolicyAccount.execute,(intent(10))));
        require(!ok&&account.nonce()==0&&token.balanceOf(PAYEE)==0);
    }
    function testDuplicateGuard() public {
        require(account.execute(intent(10)));require(!account.execute(intent(10)));
        NwetaPolicyAccount.Intent memory p=intent(10);vm.prank(APPROVER);account.approve(p,address(this));require(account.execute(p));
    }
    function testFixedTermExit() public {
        vm.warp(200001);account.close();require(token.balanceOf(address(this))==200);
        token.mint(address(account),15);
        cpu.setBad(true);
        account.recoverLateDeposit();
        require(token.balanceOf(address(this))==215&&token.balanceOf(address(account))==0);
    }
    function testAgentDenialsCannotConsumeHumanBrakeOrNonce() public {
        NwetaPolicyAccount.Intent memory pending=intent(10);
        for(uint256 i;i<3;i++){
            NwetaPolicyAccount.Intent memory attack=agentIntent(51);
            vm.prank(AGENT);
            require(!account.execute(attack));
        }
        require(account.nonce()==0&&account.agentNonce()==3);
        require(keccak256(account.agentBrakeState())==keccak256(hex"01"));
        require(account.execute(pending));
    }
    function testFuzzUnsolicitedBalanceDoesNotBlockEligiblePayment(uint128 extra) public {
        token.mint(address(account),uint256(type(uint32).max)+extra);
        require(account.execute(intent(10))&&token.balanceOf(PAYEE)==10);
    }
    function testProcessorOutageAllowsResetAndOnlyMaturedExit() public {
        require(!account.execute(intent(51)));
        cpu.setUnavailable(true);
        account.resetBrake();
        require(keccak256(account.brakeState())==keccak256(hex"00"));
        (bool ok,)=address(account).call(abi.encodeCall(account.execute,(intent(10))));
        require(!ok&&token.balanceOf(PAYEE)==0);
        (ok,)=address(account).call(abi.encodeCall(account.close,()));require(!ok);
        vm.warp(200001);
        account.close();
        require(token.balanceOf(address(this))==200);
    }
    function testOversizedMetadataRejectedWithoutConsumingIntent() public {
        cpu.setOversizedMetadata(true);
        (bool ok,)=address(account).call(abi.encodeCall(account.execute,(intent(10))));
        require(!ok&&account.nonce()==0&&token.balanceOf(PAYEE)==0);
    }
    function testGuardianQuorumRotatesUnavailableOwnerAndApprover() public {
        address first=address(0xD1);address second=address(0xD2);
        address replacement=address(0xE1);address newApprover=address(0xE2);
        address[] memory guardians=new address[](2);guardians[0]=first;guardians[1]=second;
        account.configureRecoveryGuardians(guardians,2);
        vm.prank(first);account.scheduleRecovery(replacement,newApprover);
        uint256 stale=account.recoveryId();
        account.cancelRecovery();
        require(account.recoveryThreshold()==2);
        vm.prank(first);account.scheduleRecovery(replacement,newApprover);
        uint256 id=account.recoveryId();
        (bool ok,)=address(account).call(abi.encodeCall(account.configureRecoveryGuardians,(guardians,1)));require(!ok);
        vm.prank(first);(ok,)=address(account).call(abi.encodeCall(account.approveRecovery,(stale)));require(!ok);
        vm.prank(first);account.approveRecovery(id);
        vm.prank(first);(ok,)=address(account).call(abi.encodeCall(account.approveRecovery,(id)));require(!ok);
        vm.prank(first);(ok,)=address(account).call(abi.encodeCall(account.cancelRecovery,()));require(!ok);
        vm.prank(second);account.approveRecovery(id);
        (ok,)=address(account).call(abi.encodeCall(account.executeRecovery,()));require(!ok);
        vm.warp(block.timestamp+1 days);
        vm.prank(replacement);account.executeRecovery();
        require(account.owner()==replacement&&account.approver()==newApprover&&account.revoked()&&!account.accepted());
        require(account.authorityVersion()==1&&account.nonce()==1&&account.agentNonce()==1);
        (ok,)=address(account).call(abi.encodeCall(account.executeRecovery,()));require(!ok);
        NwetaPolicyAccount.Intent memory human=intent(10);
        vm.prank(replacement);require(account.execute(human));
    }
}
