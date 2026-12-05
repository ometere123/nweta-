// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;
import "./PolicyCircuit.sol";
import "./GuardianRecovery.sol";

interface IPolicyAsset {
    function balanceOf(address) external view returns(uint256);
    function transfer(address,uint256) external returns(bool);
}

/// @notice Demonstration account with mutually accepted delegation, a fixed token and fixed
/// reviewed circuits. No arbitrary-call escape. Do not use with public funds before independent review.
/// Inputs are derived here, never supplied by the frontend. Amounts use exact uint32 token base units.
contract NwetaPolicyAccount is GuardianRecovery {
    struct Config { uint32 budget; uint32 cap; uint32 reserve; uint32 approvalThreshold; uint32 allowance; uint32 starts; uint32 ends; }
    struct Intent { address recipient; uint32 amount; uint64 nonce; uint64 deadline; bytes32 task; }
    struct Decision { bool allowed; bytes input; bytes prior; bytes next; bytes output; }
    address public immutable agent;
    address public approver;
    IPolicyAsset public immutable asset;
    PolicyCircuit public immutable budgetCircuit;
    PolicyCircuit public immutable reserveCircuit;
    PolicyCircuit public immutable quorumCircuit;
    PolicyCircuit public immutable brakeCircuit;
    PolicyCircuit public immutable compositeCircuit;
    bool public immutable sharedArithmetic;
    bool public immutable modularSum;
    Config public config;
    bytes32 public immutable terms;
    bytes32 public immutable taskScope;
    address public immutable agentRecipient;
    bool public accepted;
    bool public revoked;
    uint64 public nonce;
    uint64 public agentNonce;
    uint256 public authorityVersion;
    uint32 public spent;
    uint32 public epoch;
    uint32 public agentSpent;
    bytes public brakeState=hex"00";
    bytes public agentBrakeState=hex"00";
    mapping(bytes32=>bool) public approvals;
    mapping(bytes32=>uint64) public lastPaidAt;
    bool public closed;
    bool private entered;
    event Closed(address indexed owner,uint256 amount);
    event LateDepositRecovered(address indexed owner,uint256 amount);
    event BrakeReset(address indexed actor,uint64 nonce);
    event ApproverRotated(address indexed approver,uint256 indexed authorityVersion);
    event Accepted(bytes32 indexed terms,address indexed agent);
    event Revoked(bytes32 indexed terms);
    event Approved(bytes32 indexed digest);
    event ApprovalRevoked(bytes32 indexed digest);
    event DecisionProof(bytes32 indexed digest,address indexed circuit,bytes inputs,bytes prior,bytes next,bytes output);
    event PaymentDecision(bytes32 indexed digest,address indexed actor,address indexed recipient,uint32 amount,bool paid);
    error Invalid();
    error Unauthorized();
    error UnexpectedOutput();

    constructor(address o,address a,address g,address token,Config memory c,bytes32 task,address recipient,PolicyCircuit[5] memory circuits){
        if(msg.sender!=o||o==address(0)||a==address(0)||g==address(0)||o==a||o==g||a==g||token.code.length==0||recipient==address(0)||task==bytes32(0)||
           c.budget==0||c.cap==0||c.cap>c.budget||uint256(c.cap)+c.reserve>type(uint32).max||
           c.allowance==0||c.starts>=c.ends||c.ends<=block.timestamp)revert Invalid();
        owner=o;agent=a;approver=g;asset=IPolicyAsset(token);config=c;taskScope=task;agentRecipient=recipient;
        budgetCircuit=circuits[0];reserveCircuit=circuits[1];quorumCircuit=circuits[2];brakeCircuit=circuits[3];compositeCircuit=circuits[4];
        bool optimized=address(circuits[3])==address(0);
        sharedArithmetic=optimized;
        _shape(circuits[0],96,1,0);
        if(optimized){
            modularSum=_bindShared(circuits);
        }else{
            _shape(circuits[1],96,1,0);_shape(circuits[2],76,1,0);_shape(circuits[3],2,1,1);_shape(circuits[4],197,1,1);
        }
        terms=keccak256(abi.encode(block.chainid,address(this),o,a,g,token,c,task,recipient,circuits));
    }
    /// Two reviewed shared-arithmetic graphs are accepted, each pinned exactly:
    /// flat: 444-gate sum-limit and 790-gate root that invokes it;
    /// modular: a 469-gate sum-limit wrapper over four identical 116-gate 8-bit sum blocks,
    /// whose blocks the 813-gate root invokes directly. Both use the 157-gate comparator twice.
    function _bindShared(PolicyCircuit[5] memory circuits) private view returns(bool modular){
        PolicyCircuit root=circuits[4];
        modular=circuits[0].childCount()!=0;
        if(circuits[0]!=circuits[1]||circuits[2].gateCount()!=157||(modular
            ?circuits[0].childCount()!=4||circuits[0].gateCount()!=469||root.gateCount()!=813||root.childCount()!=8
            :circuits[0].gateCount()!=444||root.gateCount()!=790||root.childCount()!=5))revert Invalid();
        _shape(circuits[2],64,1,0);_shape(root,197,2,1);
        if(modular){
            PolicyCircuit block=circuits[0].childAt(0);
            _shape(block,26,2,0);
            if(block.gateCount()!=116)revert Invalid();
            for(uint256 i;i<4;i++)if(circuits[0].childAt(i)!=block||root.childAt(i+1)!=block)revert Invalid();
            if(root.childAt(5)!=circuits[2]||root.childAt(6)!=circuits[2])revert Invalid();
        }else if(root.childAt(1)!=circuits[0]||root.childAt(2)!=circuits[2]||root.childAt(3)!=circuits[2])revert Invalid();
    }
    function _shape(PolicyCircuit p,uint32 ni,uint32 no,uint32 ns) private view {
        if(p.nIn()!=ni||p.nOut()!=no||p.nState()!=ns)revert Invalid();p.verify();
    }
    modifier lock(){if(entered)revert Invalid();entered=true;_;entered=false;}
    function accept(bytes32 expected) external {if(msg.sender!=agent||expected!=terms||revoked)revert Unauthorized();accepted=true;emit Accepted(terms,agent);}
    function revoke() external {if(msg.sender!=owner&&msg.sender!=agent)revert Unauthorized();revoked=true;emit Revoked(terms);}
    function scheduleRecovery(address replacement,address replacementApprover) external {
        if(replacement==agent||replacement==address(this)||replacementApprover==address(0)||
           replacementApprover==replacement||replacementApprover==agent||replacementApprover==address(this)||
           recoveryGuardians[replacementApprover])revert InvalidRecovery();
        _scheduleRecovery(replacement,replacementApprover);
    }
    function _validGuardian(address signer) internal view override returns(bool){
        return signer!=owner&&signer!=agent&&signer!=approver&&signer!=address(this);
    }
    function _rotateAuthority(address,Recovery memory proposal) internal override {
        if(entered)revert InvalidRecovery();
        approver=proposal.newApprover;
        accepted=false;
        revoked=true;
        nonce++;
        agentNonce++;
        authorityVersion++;
        emit Revoked(terms);
        emit ApproverRotated(approver,authorityVersion);
    }
    function nonceFor(address actor) public view returns(uint64){
        if(actor==owner)return nonce;
        if(actor==agent)return agentNonce;
        revert Unauthorized();
    }
    function digest(Intent calldata p,address actor) public view returns(bytes32){return keccak256(abi.encode(terms,authorityVersion,actor,p));}
    function approve(Intent calldata p,address actor) external {
        if(msg.sender!=approver||p.nonce!=nonceFor(actor)||p.deadline<block.timestamp)revert Unauthorized();
        bytes32 d=digest(p,actor);approvals[d]=true;emit Approved(d);
    }
    function revokeApproval(bytes32 d) external {if(msg.sender!=approver)revert Unauthorized();delete approvals[d];emit ApprovalRevoked(d);}
    function le32(uint32 x) public pure returns(bytes4){return bytes4((x>>24)|((x>>8)&0xff00)|((x<<8)&0xff0000)|(x<<24));}
    function _run(PolicyCircuit c,bytes memory input,bytes memory prior) private view returns(Decision memory r){
        // Shared-arithmetic descriptors are all inside the composite root's REF closure, which
        // _checks verifies once per call before any evaluation. Legacy accounts verify each run.
        if(sharedArithmetic)(r.next,r.output)=c.runPreverified(input,prior);
        else (r.next,r.output)=c.run(input,prior);
        r.input=input;r.prior=prior;r.allowed=r.output.length==1&&r.output[0]==0x01;
    }
    function _emit(bytes32 d,PolicyCircuit c,Decision memory r) private {emit DecisionProof(d,address(c),r.input,r.prior,r.next,r.output);}
    function _checks(Intent calldata p, address actor) private view returns(Decision[5] memory r){
        Config memory c=config;
        uint32 used=epoch==block.timestamp/1 days?spent:0;
        uint32 bal=_reserveInput();
        bytes memory prior=actor==agent?agentBrakeState:brakeState;
        // One recursive verification covers the root, the shared comparator and sum-limit
        // descriptors bound to it in the constructor, and every reachable child. A modular
        // sum-limit wrapper is outside the root's closure, so it is verified separately.
        if(sharedArithmetic){compositeCircuit.verify();if(modularSum)budgetCircuit.verify();}
        r[0]=_run(budgetCircuit,abi.encodePacked(le32(used),le32(p.amount),le32(c.budget)),"");
        bool approved=approvals[digest(p,actor)];
        if(sharedArithmetic){
            r[1]=_run(reserveCircuit,abi.encodePacked(le32(c.reserve),le32(p.amount),le32(bal)),"");
            r[2]=_run(quorumCircuit,abi.encodePacked(le32(p.amount),le32(c.approvalThreshold)),"");
        }else{
            r[1]=_run(reserveCircuit,abi.encodePacked(le32(bal),le32(p.amount),le32(c.reserve)),"");
            r[2]=_run(quorumCircuit,abi.encodePacked(le32(p.amount),le32(c.approvalThreshold),approved?bytes1(0x01):bytes1(0),bytes1(0x01)),"");
        }
        bool delegation=actor!=agent||(accepted&&!revoked&&block.timestamp>=c.starts&&block.timestamp<=c.ends&&p.recipient==agentRecipient&&p.task==taskScope&&uint256(agentSpent)+p.amount<=c.allowance);
        bool violation=!r[0].allowed||!r[1].allowed||p.amount>c.cap||!delegation;
        if(sharedArithmetic)r[3]=Decision(false,"","","","");
        else r[3]=_run(brakeCircuit,abi.encodePacked(violation?bytes1(0x01):bytes1(0)),prior);
        r[4]=_run(compositeCircuit,_compositeInput(p,actor,violation),prior);
        if(sharedArithmetic)r[4].allowed=(uint8(r[4].output[0])&1)!=0;
    }
    function preview(Intent calldata p,address actor) external view returns(Decision[5] memory){return _checks(p,actor);}
    function execute(Intent calldata p) external lock returns(bool paid){
        address actor=msg.sender;if(actor!=owner&&actor!=agent)revert Unauthorized();
        if(actor==agent&&(!accepted||revoked||block.timestamp<config.starts||block.timestamp>config.ends))revert Unauthorized();
        if(closed||p.recipient==address(0)||p.recipient==address(this)||p.amount==0||p.nonce!=nonceFor(actor)||p.deadline<block.timestamp||p.deadline>block.timestamp+1 days)revert Invalid();
        bytes32 d=digest(p,actor);Decision[5] memory r=_checks(p,actor);
        Config memory c=config;uint32 used=epoch==block.timestamp/1 days?spent:0;
        // Independent arithmetic/transition mirror: fail closed if upgraded processor returns unexpected results.
        bool budget=uint256(used)+p.amount<=c.budget;
        bool reserve=uint256(p.amount)+c.reserve<=_reserveInput();
        bool belowThreshold=p.amount<=c.approvalThreshold;
        bool quorum=belowThreshold||approvals[d];
        bool delegation=actor!=agent||(accepted&&!revoked&&block.timestamp>=c.starts&&block.timestamp<=c.ends&&p.recipient==agentRecipient&&p.task==taskScope&&uint256(agentSpent)+p.amount<=c.allowance);
        bool violation=!budget||!reserve||p.amount>c.cap||!delegation;
        bool blocked=violation||(actor==agent?agentBrakeState[0]:brakeState[0])==0x01;
        bool composed=!blocked&&delegation&&(!isRepeat(p,actor)||approvals[d]);
        if(r[0].allowed!=budget||r[1].allowed!=reserve||r[2].allowed!=(sharedArithmetic?belowThreshold:quorum)||
           r[4].allowed!=composed||r[4].next.length!=1||r[4].next[0]!=(blocked?bytes1(0x01):bytes1(0)))revert UnexpectedOutput();
        if(sharedArithmetic){
            if(r[4].output[0]!=(blocked?bytes1(0):composed?bytes1(0x03):bytes1(0x02)))revert UnexpectedOutput();
        }else if(r[3].allowed==blocked||keccak256(r[4].next)!=keccak256(r[3].next))revert UnexpectedOutput();
        paid=budget&&reserve&&quorum&&r[4].allowed;
        // Nonce is consumed even on a denied request; denial state and proof persist.
        if(actor==agent){agentNonce++;agentBrakeState=r[4].next;}
        else{nonce++;brakeState=r[4].next;}
        delete approvals[d];
        _emit(d,budgetCircuit,r[0]);_emit(d,reserveCircuit,r[1]);_emit(d,quorumCircuit,r[2]);
        if(!sharedArithmetic)_emit(d,brakeCircuit,r[3]);
        _emit(d,compositeCircuit,r[4]);
        if(paid){
            lastPaidAt[repeatKey(p,actor)]=uint64(block.timestamp);
            epoch=uint32(block.timestamp/1 days);spent=used+p.amount;if(actor==agent)agentSpent+=p.amount;
            _transferExact(p.recipient,p.amount);
        }
        emit PaymentDecision(d,actor,p.recipient,p.amount,paid);
    }

    function repeatKey(Intent calldata p,address actor) public pure returns(bytes32){return keccak256(abi.encode(actor,p.recipient,p.amount,p.task));}
    function isRepeat(Intent calldata p,address actor) public view returns(bool){uint64 t=lastPaidAt[repeatKey(p,actor)];return t!=0&&block.timestamp<uint256(t)+1 hours;}
    function _put(bytes memory data,uint256 offset,uint256 width,uint256 v) private pure {
        for(uint256 i;i<width;i++)if(((v>>i)&1)==1)data[(offset+i)/8]|=bytes1(uint8(1<<((offset+i)%8)));
    }
    // R02 canonical field order (C12, C13, C07, C08). All values originate here.
    function _compositeInput(Intent calldata p,address actor,bool violation) private view returns(bytes memory data){
        if(block.timestamp>type(uint32).max)revert Invalid();
        data=new bytes(25);Config memory c=config;bool isAgent=actor==agent;
        _put(data,0,32,isAgent?agentSpent:0);
        _put(data,32,32,p.amount);
        _put(data,64,32,isAgent?c.allowance:type(uint32).max);
        _put(data,96,1,(!isAgent||(accepted&&!revoked&&p.recipient==agentRecipient&&p.task==taskScope))?1:0);
        _put(data,97,32,block.timestamp);
        _put(data,129,32,isAgent?c.starts:0);
        _put(data,161,32,isAgent?c.ends:type(uint32).max);
        _put(data,193,1,isRepeat(p,actor)?1:0);
        _put(data,194,1,approvals[digest(p,actor)]?1:0);
        _put(data,195,1,violation?1:0);
    }
    // Disclosed fixed-term exit: agent authority ends, owner can reclaim the remaining balance.
    // No bypass during the agreement term. This is not a public-custody recovery system.
    function close() external lock {
        if(msg.sender!=owner||closed||block.timestamp<=config.ends)revert Unauthorized();
        closed=true;revoked=true;uint256 balance=asset.balanceOf(address(this));
        if(balance!=0)_transferExact(owner,balance);
        emit Closed(owner,balance);
    }
    function recoverLateDeposit() external lock {
        if(msg.sender!=owner||!closed)revert Unauthorized();
        uint256 balance=asset.balanceOf(address(this));
        if(balance!=0)_transferExact(owner,balance);
        emit LateDepositRecovered(owner,balance);
    }
    function resetBrake() external lock {
        if(msg.sender!=owner||closed)revert Unauthorized();
        brakeState=hex"00";
        emit BrakeReset(owner,++nonce);
    }
    function resetAgentBrake() external lock {
        if(msg.sender!=owner||closed||revoked)revert Unauthorized();
        agentBrakeState=hex"00";
        emit BrakeReset(agent,++agentNonce);
    }
    function _reserveInput() private view returns(uint32) {
        // cap + reserve fits uint32. Saturation preserves the exact comparison
        // for every eligible payment. Larger amounts fail the independent cap.
        uint256 balance=asset.balanceOf(address(this));
        return balance>type(uint32).max?type(uint32).max:uint32(balance);
    }
    function _transferExact(address recipient,uint256 amount) private {
        uint256 sourceBefore=asset.balanceOf(address(this));
        uint256 recipientBefore=asset.balanceOf(recipient);
        if(sourceBefore<amount||recipientBefore>type(uint256).max-amount)revert Invalid();
        (bool ok,bytes memory ret)=address(asset).call(abi.encodeCall(IPolicyAsset.transfer,(recipient,amount)));
        if(!ok||(ret.length!=0&&(ret.length!=32||!abi.decode(ret,(bool)))))revert Invalid();
        if(asset.balanceOf(address(this))!=sourceBefore-amount||asset.balanceOf(recipient)!=recipientBefore+amount)revert Invalid();
    }
}
