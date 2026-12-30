// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Script.sol";
import "forge-std/console.sol";
import "../src/TimelockPiggyBank.sol";

/// Settles every open deposit of DEPOSITOR early, using the owner-only adminSettleDeposits.
/// The contract pays each deposit back to DEPOSITOR (the wallet that made it), never elsewhere.
/// Without --broadcast this only simulates and lists the deposits.
contract SettleDepositsScript is Script {
    function run() external {
        TimelockPiggyBank vault = TimelockPiggyBank(payable(vm.envAddress("VAULT_ADDRESS")));
        address depositor = vm.envAddress("DEPOSITOR");
        require(depositor != address(0), "DEPOSITOR not set");

        uint256 count = vault.getUserDepositCount(depositor);
        TimelockPiggyBank.Deposit[] memory all = vault.getDeposits(depositor, 0, count);

        uint256[] memory open = new uint256[](count);
        uint256 n;
        string[3] memory names = ["USDC (6 dp)", "ETH (wei)", "WBTC (8 dp)"];

        console.log("Vault owner:", vault.owner());
        console.log("Depositor (funds go back here):", depositor);
        for (uint256 i = 0; i < all.length; i++) {
            if (all[i].amount == 0 || all[i].isWithdrawn) continue;
            open[n++] = i;
            console.log("Deposit id", i);
            console.log("   amount", all[i].amount, names[uint256(all[i].assetType)]);
        }

        if (n == 0) {
            console.log("No open deposits for this wallet.");
            return;
        }

        uint256[] memory ids = new uint256[](n);
        for (uint256 i = 0; i < n; i++) ids[i] = open[i];

        vm.startBroadcast();
        require(vault.owner() == msg.sender, "Signer is not the vault owner");
        vault.adminSettleDeposits(depositor, ids);
        vm.stopBroadcast();

        console.log("Settled deposits:", n);
    }
}
