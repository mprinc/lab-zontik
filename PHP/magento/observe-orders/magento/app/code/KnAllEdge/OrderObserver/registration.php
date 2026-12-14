<?php
/**
 * KnAllEdge_OrderObserver Module Registration
 *
 * This file registers the KnAllEdge_OrderObserver module with the Magento 2
 * component registrar. It is loaded by Composer's autoloader and tells
 * Magento where to find the module source code on disk.
 *
 * @category  KnAllEdge
 * @package   KnAllEdge_OrderObserver
 */

use Magento\Framework\Component\ComponentRegistrar;

ComponentRegistrar::register(
    ComponentRegistrar::MODULE,
    'KnAllEdge_OrderObserver',
    __DIR__
);
