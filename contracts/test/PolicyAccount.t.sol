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
    function setBad(bool x) external {bad=x;}
    function setUnavailable(bool x) external {unavailable=x;}
    function setOversizedMetadata(bool x) external {oversizedMetadata=x;}
    function isCPU(address a) external view returns(bool){return a==address(this);}
    function circuitInfo(uint256 id) external pure returns(uint32,uint32,uint32,uint32){
        if(id==1||id==2)return (96,1,0,1);if(id==3)return(76,1,0,1);if(id==4)return(2,1,1,1);return(197,1,1,1);
    }
    function netlist(uint256) external view returns(bytes memory){
        if(oversizedMetadata)return new bytes(24_001);
        return hex"00000000000000";
    }
    function num(bytes memory b,uint256 off,uint256 n) public pure returns(uint256 v){for(uint256 i;i<n;i++)if(((uint8(b[(off+i)/8])>>((off+i)%8))&1)==1)v|=1<<i;}
    function eval(uint256 id,bytes calldata b) external view returns(bytes memory){
        require(!unavailable);
        bool yes;
        if(id==1)yes=num(b,0,32)+num(b,32,32)<=num(b,64,32);
        else if(id==2)yes=num(b,32,32)+num(b,64,32)<=num(b,0,32);
        else yes=num(b,0,32)<=num(b,32,32)||num(b,64,8)>=1;
        return abi.encodePacked(yes!=bad?bytes1(0x01):bytes1(0));
    }
    function step(uint256 id,bytes calldata prior,bytes calldata b) external view returns(bytes memory,bytes memory){
        bool locked;bool yes;
        if(id==4){locked=num(b,0,1)==1||(prior[0]==0x01&&num(b,1,1)==0);yes=!locked;}
        else {locked=num(b,195,1)==1||prior[0]==0x01;
            yes=!locked&&num(b,0,32)+num(b,32,32)<=num(b,64,32)&&num(b,96,1)==1&&num(b,97,32)>=num(b,129,32)&&num(b,97,32)<=num(b,161,32)&&(num(b,193,1)==0||num(b,194,1)==1);}
        return(abi.encodePacked(locked?bytes1(0x01):bytes1(0)),abi.encodePacked(yes!=bad?bytes1(0x01):bytes1(0)));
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
