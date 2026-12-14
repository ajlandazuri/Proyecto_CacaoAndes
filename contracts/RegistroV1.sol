// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Initializable} from "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import {AccessControlUpgradeable} from "@openzeppelin/contracts-upgradeable/access/AccessControlUpgradeable.sol";
import {PausableUpgradeable} from "@openzeppelin/contracts-upgradeable/utils/PausableUpgradeable.sol";
import {UUPSUpgradeable} from "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import {ReglasOperativas} from "./ReglasOperativas.sol";

/// @notice Registro de cantidades de demostración. No recibe ni transfiere fondos.
contract RegistroV1 is Initializable, AccessControlUpgradeable,
    PausableUpgradeable, UUPSUpgradeable
{
    bytes32 public constant OPERADOR = keccak256("OPERADOR");
    bytes32 public constant SEGURIDAD = keccak256("SEGURIDAD");
    bytes32 public constant ACTUALIZADOR = keccak256("ACTUALIZADOR");

    // Estas variables deben conservar nombre, tipo y orden al actualizar.
    uint256 public totalProcesado;
    uint256 public limitePorOperacion;
    uint256 public limiteDiario;
    mapping(uint256 => uint256) public procesadoPorDia;
    mapping(bytes32 => bool) public referencias;

    error ConfiguracionInvalida();
    error ReferenciaRepetida();
    error LimiteDiarioExcedido();
    error Pendiente(string tarea);
    event OperacionRegistrada(bytes32 indexed referencia, address indexed operador,
        uint256 cantidad, uint256 acumulado, uint256 dia);

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() { _disableInitializers(); }

    function initialize(address administrador, address operador, address seguridad,
        address actualizador, uint256 unitario, uint256 diario) external initializer
    {
        if (administrador == address(0) || operador == address(0)
            || seguridad == address(0) || actualizador == address(0)
            || administrador == operador || administrador == seguridad
            || administrador == actualizador || operador == seguridad
            || operador == actualizador || seguridad == actualizador
            || unitario == 0 || diario < unitario) revert ConfiguracionInvalida();
        __AccessControl_init();
        __Pausable_init();
        __UUPSUpgradeable_init();
        _grantRole(DEFAULT_ADMIN_ROLE, administrador);
        _grantRole(OPERADOR, operador);
        _grantRole(SEGURIDAD, seguridad);
        _grantRole(ACTUALIZADOR, actualizador);
        limitePorOperacion = unitario;
        limiteDiario = diario;
    }

    function registrar(bytes32 referencia, uint256 cantidad)
        external onlyRole(OPERADOR) whenNotPaused
    {
        ReglasOperativas.validarOperacion(referencia, cantidad, limitePorOperacion);
        if (referencias[referencia]) revert ReferenciaRepetida();

        uint256 dia = block.timestamp / 1 days;
        uint256 nuevoAcumuladoDiario = procesadoPorDia[dia] + cantidad;
        if (nuevoAcumuladoDiario > limiteDiario) revert LimiteDiarioExcedido();
        _comprobarLimiteExtra(cantidad);

        referencias[referencia] = true;
        totalProcesado += cantidad;
        procesadoPorDia[dia] = nuevoAcumuladoDiario;
        emit OperacionRegistrada(referencia, msg.sender, cantidad, totalProcesado, dia);
    }

    function pausar() external onlyRole(SEGURIDAD) { _pause(); }
    function reanudar() external onlyRole(SEGURIDAD) { _unpause(); }
    function version() public pure virtual returns (string memory) { return "V1"; }
    function _comprobarLimiteExtra(uint256) internal view virtual {}

    function _authorizeUpgrade(address) internal override {
        _checkRole(ACTUALIZADOR);
        _requirePaused();
    }
}
