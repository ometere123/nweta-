// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;
import "../src/PolicyCircuit.sol";
import "../src/NwetaPolicyAccount.sol";
interface VmV2 {
    function envAddress(string calldata) external returns(address);
    function envUint(string calldata) external returns(uint256);
    function envBytes32(string calldata) external returns(bytes32);
    function startBroadcast() external;
    function stopBroadcast() external;
}
contract DeployPolicyDescriptor {
    VmV2 constant vm=VmV2(address(uint160(uint256(keccak256("hevm cheat code")))));
    function run() external returns(PolicyCircuit p){
        require(block.chainid==196,"wrong chain");
        uint32[4] memory shape;
        string[4] memory names=["NIN","NOUT","NSTATE","GATE_COUNT"];
        for(uint256 i;i<4;i++){uint256 v=vm.envUint(names[i]);require(v<=type(uint32).max,"shape");shape[i]=uint32(v);}
        // The d8 root has eight direct children, the descriptor maximum.
        uint256 n=vm.envUint("REF_COUNT");require(n<=8,"refs");
        PolicyCircuit[] memory refs=new PolicyCircuit[](n);
        string[8] memory refNames=["REF_0","REF_1","REF_2","REF_3","REF_4","REF_5","REF_6","REF_7"];
        for(uint256 i;i<n;i++)refs[i]=PolicyCircuit(vm.envAddress(refNames[i]));
        address factory=vm.envAddress("TAPEOUT_FACTORY");address processor=vm.envAddress("TAPEOUT_PROCESSOR_ADDRESS");
        uint256 id=vm.envUint("TAPEOUT_CIRCUIT_ID");bytes32 hash=vm.envBytes32("EXPECTED_NETLIST_HASH");
        vm.startBroadcast();p=new PolicyCircuit(factory,processor,id,hash,shape,refs);vm.stopBroadcast();
    }
}
contract DeployPolicyAccount {
    VmV2 constant vm=VmV2(address(uint160(uint256(keccak256("hevm cheat code")))));
    function val(string memory key) private returns(uint32){uint256 x=vm.envUint(key);require(x<=type(uint32).max,"range");return uint32(x);}
    function run() external returns(NwetaPolicyAccount p){
        PolicyCircuit[5] memory circuits=[PolicyCircuit(vm.envAddress("BUDGET_DESCRIPTOR")),PolicyCircuit(vm.envAddress("RESERVE_DESCRIPTOR")),PolicyCircuit(vm.envAddress("QUORUM_DESCRIPTOR")),PolicyCircuit(vm.envAddress("BRAKE_DESCRIPTOR")),PolicyCircuit(vm.envAddress("COMPOSITE_DESCRIPTOR"))];
        return _deploy(circuits);
    }
    function runShared() external returns(NwetaPolicyAccount p){
        PolicyCircuit sum=PolicyCircuit(vm.envAddress("SUM_LIMIT_DESCRIPTOR"));
        PolicyCircuit comparison=PolicyCircuit(vm.envAddress("COMPARISON_DESCRIPTOR"));
        PolicyCircuit root=PolicyCircuit(vm.envAddress("COMPOSITE_DESCRIPTOR"));
        require(sum.processor()==sum.ORDERGUARD()&&comparison.processor()==sum.processor()&&root.processor()==sum.processor(),"wrong processor");
        for(uint256 i;i<root.childCount();i++)require(root.childAt(i).processor()==sum.processor(),"wrong REF processor");
        return _deploy([sum,sum,comparison,PolicyCircuit(address(0)),root]);
    }
    function _deploy(PolicyCircuit[5] memory circuits) private returns(NwetaPolicyAccount p){
        require(block.chainid==196,"wrong chain");
        NwetaPolicyAccount.Config memory c=NwetaPolicyAccount.Config(val("DAILY_BUDGET"),val("PAYMENT_CAP"),val("RESERVE"),val("APPROVAL_THRESHOLD"),val("AGENT_ALLOWANCE"),val("STARTS"),val("ENDS"));
        address owner=vm.envAddress("OWNER");address agent=vm.envAddress("AGENT");address approver=vm.envAddress("APPROVER");address asset=vm.envAddress("USDC_ADDRESS");address recipient=vm.envAddress("AGENT_RECIPIENT");bytes32 task=vm.envBytes32("TASK_SCOPE");
        vm.startBroadcast();p=new NwetaPolicyAccount(owner,agent,approver,asset,c,task,recipient,circuits);vm.stopBroadcast();
    }
}
