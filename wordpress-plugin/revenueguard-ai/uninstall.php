<?php

if (!defined('WP_UNINSTALL_PLUGIN')) {
    exit;
}

delete_option('rg_store_url');
delete_option('rg_backend_url');
delete_option('rg_woo_consumer_key');
delete_option('rg_woo_consumer_secret');
delete_option('rg_api_key');
delete_option('rg_connection_status');
delete_option('rg_last_checked_at');
delete_option('rg_last_error');
delete_option('rg_last_status_update');
