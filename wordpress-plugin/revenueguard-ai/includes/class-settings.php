<?php

if (!defined('ABSPATH')) {
    exit;
}

class RG_Settings {
    public static function save_settings() {
        check_ajax_referer('rg_nonce', 'nonce');

        if (!current_user_can('manage_options')) {
            wp_send_json_error(['message' => 'Unauthorized.'], 403);
        }

        $consumer_key = isset($_POST['consumer_key']) ? sanitize_text_field(wp_unslash($_POST['consumer_key'])) : '';
        $consumer_secret = isset($_POST['consumer_secret']) ? sanitize_text_field(wp_unslash($_POST['consumer_secret'])) : '';
        $store_url = isset($_POST['store_url']) ? untrailingslashit(esc_url_raw(wp_unslash($_POST['store_url']))) : '';
        $backend_url = isset($_POST['backend_url']) ? untrailingslashit(esc_url_raw(wp_unslash($_POST['backend_url']))) : '';

        if ($consumer_key === '' || $consumer_secret === '' || $store_url === '' || $backend_url === '') {
            wp_send_json_error([
                'message' => 'Store URL, backend URL, consumer key, and consumer secret are required.',
            ], 400);
        }

        update_option('rg_store_url', $store_url);
        update_option('rg_backend_url', $backend_url);
        update_option('rg_woo_consumer_key', $consumer_key);
        update_option('rg_woo_consumer_secret', $consumer_secret);

        $webhook_url = home_url('/wp-json/revenueguard/v1/alert');
        $api_key = get_option('rg_api_key', '');

        $response = wp_remote_post($backend_url . '/api/register-client', [
            'headers' => [
                'Content-Type' => 'application/json',
            ],
            'body' => wp_json_encode([
                'site_url' => $store_url,
                'webhook_url' => $webhook_url,
                'consumer_key' => $consumer_key,
                'consumer_secret' => $consumer_secret,
                'webhook_secret' => $api_key,
            ]),
            'timeout' => 20,
        ]);

        if (is_wp_error($response)) {
            self::set_local_status([
                'status' => 'error',
                'last_error' => $response->get_error_message(),
            ]);

            wp_send_json_error([
                'message' => 'Saved locally, but backend registration failed.',
                'error' => $response->get_error_message(),
            ], 502);
        }

        $status_code = wp_remote_retrieve_response_code($response);
        $body = json_decode(wp_remote_retrieve_body($response), true);

        if ($status_code < 200 || $status_code >= 300) {
            self::set_local_status([
                'status' => 'error',
                'last_error' => isset($body['error']) ? sanitize_text_field((string) $body['error']) : 'Backend rejected the registration.',
            ]);

            wp_send_json_error([
                'message' => 'Backend rejected the registration.',
                'backend' => $body,
            ], $status_code ?: 500);
        }

        $client = isset($body['client']) && is_array($body['client']) ? $body['client'] : [];
        self::set_local_status($client);

        wp_send_json_success([
            'message' => 'Store connected. Monitoring is active and the backend will check data on its schedule.',
            'backend' => $body,
            'webhook_url' => $webhook_url,
            'client' => $client,
        ]);
    }

    public static function disconnect_settings() {
        check_ajax_referer('rg_nonce', 'nonce');

        if (!current_user_can('manage_options')) {
            wp_send_json_error(['message' => 'Unauthorized.'], 403);
        }

        $store_url = untrailingslashit((string) get_option('rg_store_url', ''));
        $backend_url = untrailingslashit((string) get_option('rg_backend_url', ''));
        $api_key = (string) get_option('rg_api_key', '');

        if ($store_url === '' || $backend_url === '' || $api_key === '') {
            wp_send_json_error([
                'message' => 'Connection details are incomplete. Please save the store settings first.',
            ], 400);
        }

        $response = wp_remote_post($backend_url . '/api/disconnect-client', [
            'headers' => [
                'Content-Type' => 'application/json',
            ],
            'body' => wp_json_encode([
                'site_url' => $store_url,
                'webhook_secret' => $api_key,
            ]),
            'timeout' => 20,
        ]);

        if (is_wp_error($response)) {
            wp_send_json_error([
                'message' => 'Could not pause monitoring on the backend.',
                'error' => $response->get_error_message(),
            ], 502);
        }

        $status_code = wp_remote_retrieve_response_code($response);
        $body = json_decode(wp_remote_retrieve_body($response), true);

        if ($status_code < 200 || $status_code >= 300) {
            wp_send_json_error([
                'message' => 'Backend could not disconnect this store.',
                'backend' => $body,
            ], $status_code ?: 500);
        }

        $client = isset($body['client']) && is_array($body['client']) ? $body['client'] : ['status' => 'inactive'];
        self::set_local_status($client);

        wp_send_json_success([
            'message' => 'Store disconnected. Monitoring is paused until you connect again.',
            'client' => $client,
        ]);
    }

    public static function get_status_snapshot() {
        $defaults = [
            'status' => get_option('rg_connection_status', 'inactive'),
            'last_checked_at' => get_option('rg_last_checked_at', ''),
            'last_error' => get_option('rg_last_error', ''),
            'updated_at' => get_option('rg_last_status_update', ''),
        ];

        $store_url = untrailingslashit((string) get_option('rg_store_url', ''));
        $backend_url = untrailingslashit((string) get_option('rg_backend_url', ''));

        if ($store_url === '' || $backend_url === '') {
            return $defaults;
        }

        $response = wp_remote_get(
            add_query_arg(
                ['site_url' => $store_url],
                $backend_url . '/api/client-status'
            ),
            ['timeout' => 10]
        );

        if (is_wp_error($response)) {
            $defaults['last_error'] = $response->get_error_message();
            return $defaults;
        }

        $status_code = wp_remote_retrieve_response_code($response);
        $body = json_decode(wp_remote_retrieve_body($response), true);

        if ($status_code < 200 || $status_code >= 300 || empty($body['client']) || !is_array($body['client'])) {
            return $defaults;
        }

        self::set_local_status($body['client']);

        return wp_parse_args($body['client'], $defaults);
    }

    private static function set_local_status($client) {
        if (isset($client['status'])) {
            update_option('rg_connection_status', sanitize_text_field((string) $client['status']));
        }

        if (array_key_exists('last_checked_at', $client)) {
            update_option('rg_last_checked_at', sanitize_text_field((string) $client['last_checked_at']));
        }

        if (array_key_exists('last_error', $client)) {
            update_option('rg_last_error', sanitize_text_field((string) $client['last_error']));
        }

        if (array_key_exists('updated_at', $client)) {
            update_option('rg_last_status_update', sanitize_text_field((string) $client['updated_at']));
        }
    }
}
