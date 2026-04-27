<?php

if (!defined('ABSPATH')) {
    exit;
}

class RG_Admin {
    public function __construct() {
        add_action('admin_menu', [$this, 'register_menu']);
        add_action('admin_enqueue_scripts', [$this, 'enqueue_assets']);
        add_action('wp_ajax_rg_save_settings', ['RG_Settings', 'save_settings']);
        add_action('wp_ajax_rg_disconnect_settings', ['RG_Settings', 'disconnect_settings']);
    }

    public function register_menu() {
        add_menu_page(
            'RevenueGuard AI',
            'RevenueGuard AI',
            'manage_options',
            'rg-dashboard',
            [$this, 'dashboard_page'],
            'dashicons-chart-line',
            56
        );

        add_submenu_page(
            'rg-dashboard',
            'Dashboard',
            'Dashboard',
            'manage_options',
            'rg-dashboard',
            [$this, 'dashboard_page']
        );

        add_submenu_page(
            'rg-dashboard',
            'Settings',
            'Settings',
            'manage_options',
            'rg-settings',
            [$this, 'settings_page']
        );
    }

    public function dashboard_page() {
        include RG_PLUGIN_PATH . 'admin/pages/dashboard-page.php';
    }

    public function settings_page() {
        include RG_PLUGIN_PATH . 'admin/pages/settings-page.php';
    }

    public function enqueue_assets($hook) {
        if (strpos($hook, 'rg-dashboard') === false && strpos($hook, 'rg-settings') === false) {
            return;
        }

        $css_file = RG_PLUGIN_PATH . 'admin/assets/admin.css';
        $js_file = RG_PLUGIN_PATH . 'admin/assets/admin.js';
        $css_version = file_exists($css_file) ? (string) filemtime($css_file) : '1.0.0';
        $js_version = file_exists($js_file) ? (string) filemtime($js_file) : '1.0.0';

        wp_enqueue_style(
            'rg-admin-css',
            RG_PLUGIN_URL . 'admin/assets/admin.css',
            [],
            $css_version
        );

        wp_enqueue_script(
            'rg-admin-js',
            RG_PLUGIN_URL . 'admin/assets/admin.js',
            ['jquery'],
            $js_version,
            true
        );

        wp_localize_script('rg-admin-js', 'rgAjax', [
            'ajaxUrl' => admin_url('admin-ajax.php'),
            'nonce' => wp_create_nonce('rg_nonce'),
        ]);
    }
}
