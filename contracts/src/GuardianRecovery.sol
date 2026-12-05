// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

abstract contract GuardianRecovery {
    struct Recovery { address newOwner; address newApprover; uint64 ready; uint64 expires; uint8 approvals; }
    address public owner;
    uint8 public recoveryThreshold;
    uint256 public recoveryId;
    Recovery public recovery;
    mapping(address => bool) public recoveryGuardians;
    mapping(address => uint256) private lastVote;
    address[] private guardians;

    error InvalidRecovery();
    event RecoveryGuardiansConfigured(uint8 threshold);
    event RecoveryScheduled(uint256 indexed id,address indexed newOwner,address newApprover,uint64 expires);
    event RecoveryApproved(uint256 indexed id,address indexed guardian,uint8 approvals,uint64 ready);
    event RecoveryCanceled(uint256 indexed id);
    event OwnerRotated(address indexed oldOwner,address indexed newOwner);

    function configureRecoveryGuardians(address[] calldata signers,uint8 required) external {
        if(msg.sender!=owner||_active()||signers.length>8||required==0||required>signers.length)revert InvalidRecovery();
        for(uint256 i;i<guardians.length;i++)delete recoveryGuardians[guardians[i]];
        delete guardians;
        for(uint256 i;i<signers.length;i++){
            address signer=signers[i];
            if(signer==address(0)||signer==address(this)||!_validGuardian(signer)||recoveryGuardians[signer])revert InvalidRecovery();
            recoveryGuardians[signer]=true;
            guardians.push(signer);
        }
        recoveryThreshold=required;
    }

    function _active() internal view returns(bool){
        return recovery.newOwner!=address(0)&&block.timestamp<=recovery.expires;
    }

    function _scheduleRecovery(address replacement,address replacementApprover) internal {
        if((msg.sender!=owner&&!recoveryGuardians[msg.sender])||_active()||recoveryThreshold==0||
           replacement==address(0)||replacement==address(this)||recoveryGuardians[replacement])revert InvalidRecovery();
        recovery=Recovery(replacement,replacementApprover,0,uint64(block.timestamp+7 days),0);
        emit RecoveryScheduled(++recoveryId,replacement,replacementApprover,recovery.expires);
    }

    function approveRecovery(uint256 proposalId) external {
        if(!_active()||proposalId!=recoveryId||!recoveryGuardians[msg.sender]||lastVote[msg.sender]==proposalId)revert InvalidRecovery();
        lastVote[msg.sender]=proposalId;
        uint8 votes=++recovery.approvals;
        if(votes==recoveryThreshold){
            uint64 ready=uint64(block.timestamp+1 days);
            if(ready>recovery.expires)revert InvalidRecovery();
            recovery.ready=ready;
        }
        emit RecoveryApproved(proposalId,msg.sender,votes,recovery.ready);
    }

    function cancelRecovery() external {
        if(msg.sender!=owner||!_active())revert InvalidRecovery();
        delete recovery;
        emit RecoveryCanceled(recoveryId);
    }

    function executeRecovery() external {
        Recovery memory proposal=recovery;
        if(!_active()||proposal.ready==0||block.timestamp<proposal.ready)revert InvalidRecovery();
        delete recovery;
        address previous=owner;
        owner=proposal.newOwner;
        _rotateAuthority(previous,proposal);
        emit OwnerRotated(previous,owner);
    }

    function _validGuardian(address signer) internal view virtual returns(bool){return signer!=owner;}
    function _rotateAuthority(address previous,Recovery memory proposal) internal virtual;
}
