// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;
import "./TapeOutAdapter.sol";
interface IERC20 {function balanceOf(address) external view returns(uint256);function transfer(address,uint256) external returns(bool);}
contract NwetaAccount {
    address public immutable owner;IERC20 public immutable asset;TapeOutAdapter public immutable adapter;
    uint128 public dailyLimit=100e6;uint128 public singleLimit=50e6;uint128 public threshold=25e6;address public guardian;
    uint256 public nonce;uint256 public day;uint256 public spent;uint256 public policyVersion;bool private entered;
    struct Policy {uint128 daily;uint128 single;uint128 threshold;address guardian;uint64 ready;}
    Policy public pending;mapping(bytes32=>uint256) public approvals;mapping(address=>bool) public trusted;
    error Unauthorized();error InvalidPayment();error Rejected();error InvalidPolicy();error TransferFailed();
    event Payment(address indexed recipient,uint256 amount,uint256 indexed nonce,bytes32 digest);
    event Approval(bytes32 indexed digest,address indexed guardian,uint256 version);
    event PolicyScheduled(uint64 ready);event PolicyApplied(uint256 version);
    constructor(address o,address token,TapeOutAdapter a){if(o==address(0)||token.code.length==0||address(a).code.length==0)revert InvalidPolicy();owner=o;asset=IERC20(token);adapter=a;}
    modifier onlyOwner(){if(msg.sender!=owner)revert Unauthorized();_;}
    function digest(address recipient,uint256 amount,uint256 expectedNonce,uint256 deadline) public view returns(bytes32){return keccak256(abi.encode(block.chainid,address(this),recipient,amount,expectedNonce,deadline,policyVersion));}
    function approve(bytes32 payment) external {if(msg.sender!=guardian||guardian==address(0))revert Unauthorized();approvals[payment]=policyVersion+1;emit Approval(payment,msg.sender,policyVersion);}
    function schedulePolicy(uint128 daily,uint128 single,uint128 t,address g) external onlyOwner{if(daily==0||single==0||single>daily||t==0||g==owner)revert InvalidPolicy();pending=Policy(daily,single,t,g,uint64(block.timestamp+1 days));emit PolicyScheduled(pending.ready);}
    function cancelPolicy() external onlyOwner{delete pending;}
    function applyPolicy() external onlyOwner{Policy memory p=pending;if(p.ready==0||block.timestamp<p.ready)revert InvalidPolicy();dailyLimit=p.daily;singleLimit=p.single;threshold=p.threshold;guardian=p.guardian;delete pending;policyVersion++;emit PolicyApplied(policyVersion);}
    function setTrusted(address recipient,bool value) external onlyOwner{if(value)revert InvalidPolicy();trusted[recipient]=false;policyVersion++;}
    function preview(address recipient,uint256 amount,uint256 expectedNonce,uint256 deadline) public view returns(bool allowed,bool within,bool required){uint256 used=day==block.timestamp/1 days?spent:0;within=amount>0&&amount<=singleLimit&&used+amount<=dailyLimit&&asset.balanceOf(address(this))>=amount;required=guardian!=address(0)&&amount>=threshold&&!trusted[recipient];bool approved=approvals[digest(recipient,amount,expectedNonce,deadline)]==policyVersion+1;bool auth=msg.sender==owner&&recipient!=address(0)&&recipient!=address(this)&&expectedNonce==nonce&&deadline>=block.timestamp&&deadline<=block.timestamp+1 days;allowed=adapter.evaluate(auth,within,required,approved);}
    function execute(address recipient,uint256 amount,uint256 expectedNonce,uint256 deadline) external onlyOwner {if(entered)revert InvalidPayment();entered=true;(bool allowed,,)=preview(recipient,amount,expectedNonce,deadline);if(!allowed)revert Rejected();bytes32 d=digest(recipient,amount,expectedNonce,deadline);delete approvals[d];if(day!=block.timestamp/1 days){day=block.timestamp/1 days;spent=0;}spent+=amount;nonce++;(bool ok,bytes memory ret)=address(asset).call(abi.encodeCall(IERC20.transfer,(recipient,amount)));if(!ok||(ret.length!=0&&!abi.decode(ret,(bool))))revert TransferFailed();emit Payment(recipient,amount,expectedNonce,d);entered=false;}
}
contract NwetaAccountFactory{
    address public immutable asset;TapeOutAdapter public immutable adapter;mapping(address=>address) public accountOf;event AccountCreated(address indexed owner,address indexed account);
    constructor(address token,TapeOutAdapter a){if(token.code.length==0||address(a).code.length==0)revert();asset=token;adapter=a;}
    function createAccount() external returns(address account){account=accountOf[msg.sender];if(account!=address(0))return account;account=address(new NwetaAccount(msg.sender,asset,adapter));accountOf[msg.sender]=account;emit AccountCreated(msg.sender,account);}
}