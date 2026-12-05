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
    uint256 public constant MAX_VERIFY_GAS = 2_500_000;
    uint256 private constant MAX_NETLIST_BYTES = 24_000;
    uint256 private constant MAX_REF_DEPTH = 4;
    PolicyCircuit[] private children;
    address public constant ORDERGUARD = 0x57F319CF056F72F48cF1dbb670F2A3DB007Aa355;
    address private constant ORDERGUARD_BEACON = 0xf70d1ed4f62CF3780157B0b421b7E2F45bD0991C;
    address private constant ORDERGUARD_IMPLEMENTATION = 0x977f217887E085D298Cb3819cDAD5A0ee35F29B2;

    error InvalidCircuit();
    constructor(address factory,address cpu,uint256 id,bytes32 expected,uint32[4] memory shape,PolicyCircuit[] memory refs) {
        if(factory.code.length==0 || cpu.code.length==0 || !ITapePolicyFactory(factory).isCPU(cpu) ||
           shape[0]>1024 || shape[1]==0 || shape[1]>255 || shape[2]>64 || shape[3]>20000 ||
           refs.length>8) revert InvalidCircuit();
        if(cpu==ORDERGUARD&&(factory!=0x1f09DAeFA827f02CBb40967cc91b259763760761||
           factory.codehash!=0x5cddc08137fc81eb8ba1d37902e77553152c2f639b6bf6f601ecb094e2cae5c8))revert InvalidCircuit();
        processor=cpu; circuitId=id;netlistHash=expected;
        nIn=shape[0];nOut=shape[1];nState=shape[2];gateCount=shape[3];
        for(uint256 i;i<refs.length;i++) {
            if(address(refs[i]).code.length==0) revert InvalidCircuit();
            children.push(refs[i]);
        }
        verify();
    }
    function verify() public view { verifyBounded(MAX_REF_DEPTH); }
    function childCount() external view returns(uint256){return children.length;}
    function childAt(uint256 index) external view returns(PolicyCircuit){return children[index];}

    function _attestOrderGuard() private view {
        // The pinned proxy runtime embeds this beacon address and delegates only
        // to the implementation returned by it. An upgrade suspends evaluation.
        if(processor.codehash!=0x57aa306fd0be97087da3534e03398f5ff4efd533b5be4e45a405ce86fa6717d5||
           ORDERGUARD_BEACON.codehash!=0xc7cc9854e1465f48d6d8d6d220c04efa6509939832930be4b04ee7fe86575362||
           ORDERGUARD_IMPLEMENTATION.codehash!=0x7a15c353205e5245f40f5f5524542a982a4bb3b9a28476e4f10845163f941b30||
           abi.decode(_read(ORDERGUARD_BEACON,abi.encodeWithSignature("implementation()"),30_000,32),(address))!=ORDERGUARD_IMPLEMENTATION)
            revert InvalidCircuit();
    }

    function verifyBounded(uint256 depth) public view {
        if(depth>MAX_REF_DEPTH)revert InvalidCircuit();
        uint256 startingGas=gasleft();
        if(processor==ORDERGUARD)_attestOrderGuard();
        bytes memory info=_read(processor,abi.encodeCall(ITapePolicyCPU.circuitInfo,(circuitId)),150_000,128);
        if(info.length!=128)revert InvalidCircuit();
        (uint32 a,uint32 b,uint32 c,uint32 d)=abi.decode(info,(uint32,uint32,uint32,uint32));
        bytes memory nl=abi.decode(_read(processor,abi.encodeCall(ITapePolicyCPU.netlist,(circuitId)),600_000,MAX_NETLIST_BYTES+64),(bytes));
        if(a!=nIn||b!=nOut||c!=nState||d!=gateCount||keccak256(nl)!=netlistHash)revert InvalidCircuit();
        uint256 p;uint256 r;
        // A descriptor referenced more than once in the same netlist is fully
        // verified on its first occurrence within this call. Each REF record is
        // still matched against the descriptor's processor, ID and shape.
        PolicyCircuit[] memory verified=new PolicyCircuit[](children.length);
        uint256 verifiedCount;
        while(p<nl.length){
            if(startingGas-gasleft()>MAX_VERIFY_GAS)revert InvalidCircuit();
            uint8 op=uint8(nl[p]);
            if(op==0){p+=7;}
            else if(op==1){p+=4;}
            else if(op==2){
                if(depth==0||p+31>nl.length||r>=children.length)revert InvalidCircuit();
                address cpu;uint64 id;
                for(uint256 j=1;j<=20;j++)cpu=address(uint160(cpu)<<8|uint160(uint8(nl[p+j])));
                for(uint256 j=21;j<=28;j++)id=(id<<8)|uint64(uint8(nl[p+j]));
                PolicyCircuit child=children[r++];
                if(processor==ORDERGUARD&&cpu!=ORDERGUARD)revert InvalidCircuit();
                if(_descriptorWord(child,child.processor.selector)!=uint160(cpu)||
                   _descriptorWord(child,child.circuitId.selector)!=id||
                   _descriptorWord(child,child.nIn.selector)!=uint8(nl[p+29])||
                   _descriptorWord(child,child.nOut.selector)!=uint8(nl[p+30]))revert InvalidCircuit();
                uint256 consumed=startingGas-gasleft();
                if(consumed>=MAX_VERIFY_GAS)revert InvalidCircuit();
                bool repeated;
                for(uint256 j;j<verifiedCount;j++)if(verified[j]==child){repeated=true;break;}
                if(!repeated){
                    _read(address(child),abi.encodeCall(child.verifyBounded,(depth-1)),MAX_VERIFY_GAS-consumed,0);
                    verified[verifiedCount++]=child;
                }
                p+=31+3*uint256(uint8(nl[p+29]));
            } else revert InvalidCircuit();
            if(p>nl.length)revert InvalidCircuit();
        }
        if(r!=children.length)revert InvalidCircuit();
    }
    function _descriptorWord(PolicyCircuit descriptor,bytes4 selector) private view returns(uint256) {
        return abi.decode(_read(address(descriptor),abi.encodeWithSelector(selector),30_000,32),(uint256));
    }
    function _read(address target,bytes memory input,uint256 gasLimit,uint256 maxBytes) private view returns(bytes memory result) {
        bool ok;
        uint256 size;
        assembly ("memory-safe") {
            ok := staticcall(gasLimit,target,add(input,32),mload(input),0,0)
            size := returndatasize()
        }
        if(!ok||size>maxBytes)revert InvalidCircuit();
        result=new bytes(size);
        assembly ("memory-safe") { returndatacopy(add(result,32),0,size) }
    }
    function canonical(bytes memory v,uint256 n) internal pure returns(bool) {
        return v.length==(n+7)/8&&(n%8==0||uint8(v[v.length-1])>>(n%8)==0);
    }
    function run(bytes calldata input,bytes calldata state) external view returns(bytes memory next,bytes memory out){
        verify();
        return _evaluate(input,state);
    }
    /// @notice Evaluation without repeating descriptor verification. It grants no authority.
    /// A caller may rely on the result only after verify() succeeded in the same transaction on
    /// this descriptor or on an ancestor whose verified closure contains it, with no
    /// state-changing call in between.
    function runPreverified(bytes calldata input,bytes calldata state) external view returns(bytes memory next,bytes memory out){
        return _evaluate(input,state);
    }
    function _evaluate(bytes calldata input,bytes calldata state) private view returns(bytes memory next,bytes memory out){
        if(!canonical(input,nIn)||!canonical(state,nState))revert InvalidCircuit();
        if(nState==0){
            out=abi.decode(_read(processor,abi.encodeCall(ITapePolicyCPU.eval,(circuitId,input)),MAX_CALL_GAS,96),(bytes));
            next=new bytes(0);
        }else{
            (next,out)=abi.decode(_read(processor,abi.encodeCall(ITapePolicyCPU.step,(circuitId,state,input)),MAX_CALL_GAS,192),(bytes,bytes));
        }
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
