<?php

if (!defined('ABSPATH')) {
    exit;
}

class RG_Activator {
    public static function activate() {
        global $wpdb;

        $table_name = $wpdb->prefix . 'rg_alerts';
        $charset_collate = $wpdb->get_charset_collate();

        $sql = "CREATE TABLE {$table_name} (
            id BIGINT(20) UNSIGNED NOT NULL AUTO_INCREMENT,
            platform VARCHAR(50) NOT NULL DEFAULT 'woocommerce',
            metric_name VARCHAR(100) NOT NULL,
            current_value DECIMAL(20, 4) NOT NULL DEFAULT 0,
            previous_value DECIMAL(20, 4) NOT NULL DEFAULT 0,
            change_percentage DECIMAL(10, 2) NOT NULL DEFAULT 0,
            severity VARCHAR(20) NOT NULL DEFAULT 'low',
            message TEXT NOT NULL,
            payload LONGTEXT NULL,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (id),
            KEY metric_name (metric_name),
            KEY severity (severity),
            KEY created_at (created_at)
        ) {$charset_collate};";

        require_once ABSPATH . 'wp-admin/includes/upgrade.php';
        dbDelta($sql);

        if (!get_option('rg_api_key')) {
            update_option('rg_api_key', wp_generate_password(32, false, false));
        }
    }
}
