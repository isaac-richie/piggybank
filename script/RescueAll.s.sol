// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Script.sol";
import "forge-std/console.sol";
import "../src/TimelockPiggyBank.sol";

/// Sends every withdrawable surplus (USDC, WBTC, ETH) from the vault to RECIPIENT.
/// User deposits stay reserved: the contract only lets the owner take balances above them.
/// Without --broadcast this only simulates and prints the amounts.
contract RescueAllScript is Script {
    function run() external {
        TimelockPiggyBank vault = TimelockPiggyBank(payable(vm.envAddress("VAULT_ADDRESS")));
        address to = vm.envAddress("RECIPIENT");
        require(to != address(0), "RECIPIENT not set");

        IERC20 usdc = vault.usdcToken();
        IERC20 wbtc = vault.wbtcToken();

        uint256 usdcBal = usdc.balanceOf(address(vault));
        uint256 wbtcBal = wbtc.balanceOf(address(vault));
        uint256 ethBal = address(vault).balance;
        uint256 usdcSurplus = _surplus(usdcBal, vault.totalReservedUSDC());
        uint256 wbtcSurplus = _surplus(wbtcBal, vault.totalReservedWBTC());
        uint256 ethSurplus = _surplus(ethBal, vault.totalReservedETH());

        console.log("Vault owner:   ", vault.owner());
        console.log("Recipient:     ", to);
        console.log("USDC balance / reserved / surplus (6 dp):", usdcBal, vault.totalReservedUSDC(), usdcSurplus);
        console.log("WBTC balance / reserved / surplus (8 dp):", wbtcBal, vault.totalReservedWBTC(), wbtcSurplus);
        console.log("ETH  balance / reserved / surplus (wei): ", ethBal, vault.totalReservedETH(), ethSurplus);

        if (usdcSurplus + wbtcSurplus + ethSurplus == 0) {
            console.log("Nothing to rescue: everything in the vault belongs to depositors.");
            return;
        }

        vm.startBroadcast();
        require(vault.owner() == msg.sender, "Signer is not the vault owner");
        if (usdcSurplus > 0) vault.rescueTokens(address(usdc), usdcSurplus, to);
        if (wbtcSurplus > 0) vault.rescueTokens(address(wbtc), wbtcSurplus, to);
        if (ethSurplus > 0) vault.rescueETH(to);
        vm.stopBroadcast();
    }

    function _surplus(uint256 bal, uint256 reserved) private pure returns (uint256) {
        return bal > reserved ? bal - reserved : 0;
    }
}
