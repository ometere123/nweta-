// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;
import "../src/NwetaAccount.sol";
interface Vm {function prank(address) external;function warp(uint256) external;function expectRevert() external;}
contract MockCPU is IProcessor {
function circuitInfo(uint256) external pure returns(uint32,uint32,uint32,uint32){return(4,1,0,6);}function netlist(uint256) external pure returns(bytes memory){return hex"00000005000005000000040000060000000200000300000008000008000000070000090000000a00000a";}function eval(uint256,bytes calldata input) external pure returns(bytes memory){uint8 x=uint8(input[0]);return abi.encodePacked(uint8((x&3)==3&&((x&4)==0||(x&8)!=0)?1:0));}}
contract MockToken {mapping(address=>uint256) public balanceOf;function mint(address to,uint256 amount) external {balanceOf[to]+=amount;}function transfer(address to,uint256 amount) external returns(bool){balanceOf[msg.sender]-=amount;balanceOf[to]+=amount;return true;}}
contract NwetaTest {Vm constant vm=Vm(address(uint160(uint256(keccak256("hevm cheat code")))));NwetaAccount account;MockToken token;TapeOutAdapter adapter;address constant BOB=address(0xB0B);address constant G=address(0xCAFE);
function setUp() public {MockCPU cpu=new MockCPU();adapter=new TapeOutAdapter(address(cpu),1);token=new MockToken();account=new NwetaAccount(address(this),address(token),adapter);token.mint(address(account),1000e6);}
function testTruthTable() public view {for(uint8 i=0;i<16;i++){bool a=(i&1)!=0;bool b=(i&2)!=0;bool r=(i&4)!=0;bool g=(i&8)!=0;require(adapter.evaluate(a,b,r,g)==(a&&b&&(!r||g)));}}
function testPayment() public {account.execute(BOB,25e6,0,block.timestamp+100);require(token.balanceOf(BOB)==25e6&&account.nonce()==1);}
function testRejectOverLimit() public {vm.expectRevert();account.execute(BOB,51e6,0,block.timestamp+100);}
function testRejectReplay() public {account.execute(BOB,1e6,0,block.timestamp+100);vm.expectRevert();account.execute(BOB,1e6,0,block.timestamp+100);}
function testRejectUnauthorized() public {vm.prank(BOB);vm.expectRevert();account.execute(BOB,1e6,0,block.timestamp+100);}
function testDailyLimit() public {account.execute(BOB,50e6,0,block.timestamp+100);account.execute(BOB,50e6,1,block.timestamp+100);vm.expectRevert();account.execute(BOB,1e6,2,block.timestamp+100);}
function testGuardian() public {account.schedulePolicy(100e6,50e6,10e6,G);vm.warp(block.timestamp+1 days);account.applyPolicy();uint256 deadline=block.timestamp+100;vm.expectRevert();account.execute(BOB,20e6,0,deadline);bytes32 d=account.digest(BOB,20e6,0,deadline);vm.prank(G);account.approve(d);account.execute(BOB,20e6,0,deadline);require(token.balanceOf(BOB)==20e6);}
function testGuardianCannotExecuteOrBypassLimit() public {account.schedulePolicy(100e6,50e6,10e6,G);vm.warp(block.timestamp+1 days);account.applyPolicy();vm.prank(G);vm.expectRevert();account.execute(BOB,20e6,0,block.timestamp+100);bytes32 d=account.digest(BOB,51e6,0,block.timestamp+100);vm.prank(G);account.approve(d);vm.prank(address(this));vm.expectRevert();account.execute(BOB,51e6,0,block.timestamp+100);}
function testPolicyDelay() public {account.schedulePolicy(100e6,50e6,10e6,G);vm.expectRevert();account.applyPolicy();}
function testExpired() public {vm.warp(1000);vm.expectRevert();account.execute(BOB,1e6,0,999);}
function testRecoveryThresholdDelayAndFactoryRotation() public {NwetaAccountFactory factory=new NwetaAccountFactory(address(token),adapter);address child=factory.createAccount();NwetaAccount fresh=NwetaAccount(child);address[] memory guardians=new address[](1);guardians[0]=G;fresh.configureRecoveryGuardians(guardians,1);address next=address(0xD00D);vm.prank(G);fresh.scheduleRecovery(next);uint256 proposal=fresh.recoveryId();vm.prank(G);fresh.approveRecovery(proposal);vm.expectRevert();fresh.executeRecovery();vm.warp(block.timestamp+1 days);fresh.executeRecovery();require(fresh.owner()==next&&factory.accountOf(next)==child&&factory.accountOf(address(this))==address(0));}
}
