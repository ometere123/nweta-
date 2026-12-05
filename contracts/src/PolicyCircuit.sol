// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

interface ITapePolicyCPU {
    function circuitInfo(uint256) external view returns (uint32,uint32,uint32,uint32);
    function netlist(uint256) external view returns (bytes memory);
    function eval(uint256,bytes calldata) external view returns (bytes memory);
    function step(uint256,bytes calldata,bytes calldata) external view returns (bytes memory,bytes memory);
}
interface ITapePolicyFactory { function isCPU(address) external view returns(bool); }

/// @notice Immutable descriptor for one reviewed circuit. Pin the exact bytes, dimensions and REF closure.
/// The processor's upgradeable execution logic is still a trust dependency.
contract PolicyCircuit {
    address public immutable processor;
    uint256 public immutable circuitId;
    bytes32 public immutable netlistHash;
    uint32 public immutable nIn;
    uint32 public immutable nOut;
    uint32 public immutable nState;
    uint32 public immutable gateCount;
    uint256 public constant MAX_CALL_GAS = 3_000_000;
    PolicyCircuit[] private children;

    error InvalidCircuit();
    constructor(address factory,address cpu,uint256 id,bytes32 expected,uint32[4] memory shape,PolicyCircuit[] memory refs) {
        if(factory.code.length==0 || cpu.code.length==0 || !ITapePolicyFactory(factory).isCPU(cpu) ||
           shape[0]>1024 || shape[1]==0 || shape[1]>255 || shape[2]>64 || shape[3]>20000 ||
           refs.length>8) revert InvalidCircuit();
        processor=cpu; circuitId=id;netlistHash=expected;
        nIn=shape[0];nOut=shape[1];nState=shape[2];gateCount=shape[3];
        for(uint256 i;i<refs.length;i++) {
            if(address(refs[i]).code.length==0) revert InvalidCircuit();
            children.push(refs[i]);
        }
        verify();
    }
    function verify() public view {
        (uint32 a,uint32 b,uint32 c,uint32 d)=ITapePolicyCPU(processor).circuitInfo(circuitId);
        bytes memory nl=ITapePolicyCPU(processor).netlist(circuitId);
        if(a!=nIn||b!=nOut||c!=nState||d!=gateCount||keccak256(nl)!=netlistHash)revert InvalidCircuit();
        uint256 p;uint256 r;
        while(p<nl.length){
            uint8 op=uint8(nl[p]);
            if(op==0){p+=7;}
            else if(op==1){p+=4;}
            else if(op==2){
                if(p+31>nl.length||r>=children.length)revert InvalidCircuit();
                address cpu;uint64 id;
                for(uint256 j=1;j<=20;j++)cpu=address(uint160(cpu)<<8|uint160(uint8(nl[p+j])));
                for(uint256 j=21;j<=28;j++)id=(id<<8)|uint64(uint8(nl[p+j]));
                PolicyCircuit child=children[r++];
                if(child.processor()!=cpu||child.circuitId()!=id||child.nIn()!=uint8(nl[p+29])||child.nOut()!=uint8(nl[p+30]))revert InvalidCircuit();
                child.verify();
                p+=31+3*uint256(uint8(nl[p+29]));
            } else revert InvalidCircuit();
            if(p>nl.length)revert InvalidCircuit();
        }
        if(r!=children.length)revert InvalidCircuit();
    }
    function canonical(bytes memory v,uint256 n) internal pure returns(bool) {
        return v.length==(n+7)/8&&(n%8==0||uint8(v[v.length-1])>>(n%8)==0);
    }
    function run(bytes calldata input,bytes calldata state) external view returns(bytes memory next,bytes memory out){
        verify();
        if(!canonical(input,nIn)||!canonical(state,nState))revert InvalidCircuit();
        if(nState==0){out=ITapePolicyCPU(processor).eval{gas:MAX_CALL_GAS}(circuitId,input);next=new bytes(0);}
        else (next,out)=ITapePolicyCPU(processor).step{gas:MAX_CALL_GAS}(circuitId,state,input);
        if(!canonical(next,nState)||!canonical(out,nOut))revert InvalidCircuit();
    }
}

/// @notice Stateless proof entrypoint. It grants no payment authority.
/// Only accounts using their own trusted facts can interpret the result as authorization.
contract NwetaPolicyRegistry {
    mapping(bytes32=>address) public descriptor;
    event Registered(bytes32 indexed key,address indexed circuit,address indexed publisher);
    function register(PolicyCircuit c) external returns(bytes32 key){
        c.verify();
        key=keccak256(abi.encode(block.chainid,c.processor(),c.circuitId(),c.netlistHash()));
        require(descriptor[key]==address(0),"already listed");
        descriptor[key]=address(c);
        emit Registered(key,address(c),msg.sender);
    }
}
