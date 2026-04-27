<?php
/**
 * Plugin Name: RevenueGuard AI
 * Description: Connects a WooCommerce store to the RevenueGuard backend and displays incoming anomaly alerts.
 * Version: 1.0.0
 * Author: RevenueGuard AI
 */

if (!defined('ABSPATH')) {
    exit;
}

define('RG_PLUGIN_FILE', __FILE__);
define('RG_PLUGIN_PATH', plugin_dir_path(__FILE__));
define('RG_PLUGIN_URL', plugin_dir_url(__FILE__));

require_once RG_PLUGIN_PATH . 'includes/class-activator.php';
require_once RG_PLUGIN_PATH . 'includes/class-settings.php';
require_once RG_PLUGIN_PATH . 'includes/class-webhook.php';
require_once RG_PLUGIN_PATH . 'admin/class-admin.php';

register_activation_hook(__FILE__, ['RG_Activator', 'activate']);

function rg_boot_plugin() {
    new RG_Webhook();
    new RG_Admin();
}

add_action('plugins_loaded', 'rg_boot_plugin');
