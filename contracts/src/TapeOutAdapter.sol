// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;
interface IProcessor {function circuitInfo(uint256 id) external view returns(uint32,uint32,uint32,uint32);function netlist(uint256 id) external view returns(bytes memory);function eval(uint256 id,bytes calldata inputs) external view returns(bytes memory);}
contract TapeOutAdapter {
    bytes public constant EXPECTED=hex"00000005000005000000040000060000000200000300000008000008000000070000090000000a00000a";
    IProcessor public immutable processor;uint256 public immutable circuitId;
    error InvalidCircuit(); error InvalidOutput();
    constructor(address cpu,uint256 id){if(cpu.code.length==0)revert InvalidCircuit();processor=IProcessor(cpu);circuitId=id;_verify();for(uint8 i=0;i<16;i++)_evaluate(i);}
    function _verify() internal view {(uint32 a,uint32 b,uint32 c,uint32 d)=processor.circuitInfo(circuitId);if(a!=4||b!=1||c!=0||d!=6||keccak256(processor.netlist(circuitId))!=keccak256(EXPECTED))revert InvalidCircuit();}
    function _evaluate(uint8 bits) internal view returns(bool){bytes memory out=processor.eval(circuitId,abi.encodePacked(bits));bool expected=(bits&3)==3&&((bits&4)==0||(bits&8)!=0);if(out.length!=1||uint8(out[0])!=(expected?1:0))revert InvalidOutput();return uint8(out[0])==1;}
    function evaluate(bool auth,bool within,bool required,bool approved) external view returns(bool){_verify();uint8 bits=(auth?uint8(1):0)|(within?uint8(2):0)|(required?uint8(4):0)|(approved?uint8(8):0);return _evaluate(bits);}
}