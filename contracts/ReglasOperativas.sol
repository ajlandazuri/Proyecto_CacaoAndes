// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

/// @notice Reglas reutilizables sin almacenamiento propio.
library ReglasOperativas {
    error ReferenciaVacia();
    error CantidadCero();
    error LimiteUnitarioExcedido();
    error Pendiente(string tarea);

    function validarOperacion(bytes32 referencia, uint256 cantidad, uint256 limite)
        internal pure
    {
        if (referencia == bytes32(0)) revert ReferenciaVacia();
        if (cantidad == 0) revert CantidadCero();
        if (cantidad > limite) revert LimiteUnitarioExcedido();
    }
}
