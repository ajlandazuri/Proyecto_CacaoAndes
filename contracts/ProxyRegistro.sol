// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {ERC1967Proxy} from "@openzeppelin/contracts/proxy/ERC1967/ERC1967Proxy.sol";

/// @notice Conserva dirección y estado; initialize se invoca en el constructor.
contract ProxyRegistro is ERC1967Proxy {
    constructor(address implementacion, bytes memory inicializacion)
        ERC1967Proxy(implementacion, inicializacion) {}
}
