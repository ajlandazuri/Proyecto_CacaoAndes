// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {RegistroV1} from "./RegistroV1.sol";

/// @notice Extiende V1 añadiendo estado al final y conservando los controles previos.
contract RegistroV2 is RegistroV1 {
    uint256 public limiteGlobal;
    error LimiteGlobalExcedido();
    error ConfiguracionV2Pendiente();

    function initializeV2(uint256 global)
        external reinitializer(2) onlyRole(DEFAULT_ADMIN_ROLE) whenPaused
    {
        if (global == 0 || global < totalProcesado) revert ConfiguracionInvalida();
        limiteGlobal = global;
    }

    function version() public pure override returns (string memory) { return "V2"; }

    function _comprobarLimiteExtra(uint256 cantidad) internal view override {
        if (limiteGlobal == 0) revert ConfiguracionV2Pendiente();
        if (totalProcesado + cantidad > limiteGlobal) revert LimiteGlobalExcedido();
    }
}
