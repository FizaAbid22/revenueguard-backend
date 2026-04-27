<?php

if (!defined('ABSPATH')) {
    exit;
}

class RG_Webhook {
    public function __construct() {
        add_action('rest_api_init', [$this, 'register_routes']);
    }

    public function register_routes() {
        register_rest_route('revenueguard/v1', '/alert', [
            'methods' => WP_REST_Server::CREATABLE,
            'callback' => [$this, 'receive_alert'],
            'permission_callback' => [$this, 'verify_request'],
        ]);
    }

    public function verify_request($request) {
        $api_key = (string) $request->get_header('x-api-key');
        $valid_key = (string) get_option('rg_api_key', '');

        if ($valid_key === '' || !hash_equals($valid_key, $api_key)) {
            return new WP_Error('rg_forbidden', 'Invalid API key.', ['status' => 403]);
        }

        return true;
    }

    public function receive_alert($request) {
        global $wpdb;

        $params = $request->get_json_params();
        $metric = isset($params['metric']) ? sanitize_text_field($params['metric']) : '';

        if ($metric === '') {
            return new WP_REST_Response([
                'status' => 'error',
                'message' => 'Metric is required.',
            ], 400);
        }

        $table_name = $wpdb->prefix . 'rg_alerts';

        $wpdb->insert(
            $table_name,
            [
                'platform' => sanitize_text_field($params['platform'] ?? 'woocommerce'),
                'metric_name' => $metric,
                'current_value' => isset($params['current']) ? (float) $params['current'] : 0,
                'previous_value' => isset($params['previous']) ? (float) $params['previous'] : 0,
                'change_percentage' => isset($params['change']) ? (float) $params['change'] : 0,
                'severity' => sanitize_text_field($params['severity'] ?? 'low'),
                'message' => sanitize_textarea_field($params['message'] ?? ''),
                'payload' => wp_json_encode($params),
            ],
            ['%s', '%s', '%f', '%f', '%f', '%s', '%s', '%s']
        );

        return new WP_REST_Response([
            'status' => 'success',
            'message' => 'Alert received.',
        ], 200);
    }
}
