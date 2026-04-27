<?php

if (!defined('ABSPATH')) {
    exit;
}

$store_url = get_option('rg_store_url', home_url());
$backend_url = get_option('rg_backend_url', 'http://localhost:3000');
$consumer_key = get_option('rg_woo_consumer_key', '');
$consumer_secret = get_option('rg_woo_consumer_secret', '');
$webhook_url = home_url('/wp-json/revenueguard/v1/alert');
$api_key = get_option('rg_api_key', '');
$status_snapshot = RG_Settings::get_status_snapshot();
$connection_status = isset($status_snapshot['status']) ? (string) $status_snapshot['status'] : 'inactive';
$last_checked_at = !empty($status_snapshot['last_checked_at']) ? (string) $status_snapshot['last_checked_at'] : 'Not checked yet';
$last_error = !empty($status_snapshot['last_error']) ? (string) $status_snapshot['last_error'] : 'No recent backend errors';
$status_label = $connection_status === 'active' ? 'Monitoring Active' : ($connection_status === 'inactive' ? 'Monitoring Paused' : 'Attention Needed');
?>

<div class="wrap rg-wrap" id="rg_settings_shell" data-connection-state="<?php echo esc_attr($connection_status); ?>">
    <div class="rg-hero">
        <div>
            <p class="rg-eyebrow">RevenueGuard AI</p>
            <h1>WooCommerce Monitoring Settings</h1>
            <p class="rg-subtitle">Your backend should stay online all the time. This page simply connects or pauses this store inside that running service.</p>
        </div>
        <div class="rg-hero-status">
            <span class="rg-pill rg-pill-<?php echo esc_attr($connection_status); ?>" id="rg_state_badge"><?php echo esc_html($status_label); ?></span>
            <p><strong>Last backend check:</strong> <?php echo esc_html($last_checked_at); ?></p>
        </div>
    </div>

    <div class="rg-grid rg-grid-settings">
        <div class="rg-card">
            <h2>Store Connection</h2>
            <p>The backend will use these credentials to fetch WooCommerce data every hour while this store is active.</p>

            <table class="form-table" role="presentation">
                <tr>
                    <th scope="row"><label for="rg_store_url">Store URL</label></th>
                    <td><input type="url" id="rg_store_url" class="regular-text" value="<?php echo esc_attr($store_url); ?>"></td>
                </tr>
                <tr>
                    <th scope="row"><label for="rg_backend_url">Backend URL</label></th>
                    <td><input type="url" id="rg_backend_url" class="regular-text" value="<?php echo esc_attr($backend_url); ?>"></td>
                </tr>
                <tr>
                    <th scope="row"><label for="rg_consumer_key">Consumer Key</label></th>
                    <td><input type="text" id="rg_consumer_key" class="regular-text" value="<?php echo esc_attr($consumer_key); ?>" autocomplete="off"></td>
                </tr>
                <tr>
                    <th scope="row"><label for="rg_consumer_secret">Consumer Secret</label></th>
                    <td><input type="password" id="rg_consumer_secret" class="regular-text" value="<?php echo esc_attr($consumer_secret); ?>" autocomplete="new-password"></td>
                </tr>
            </table>

            <div class="rg-actions">
                <button class="button button-primary" id="rg_save_settings"><?php echo $connection_status === 'active' ? 'Connected' : 'Connect Store'; ?></button>
                <button class="button" id="rg_disconnect_settings"><?php echo $connection_status === 'active' ? 'Disconnect Store' : 'Disconnected'; ?></button>
            </div>
            <p id="rg_status" class="rg-status"></p>
        </div>

        <div class="rg-card rg-stack">
            <div>
                <h2>Monitoring Status</h2>
                <p><strong>Current state:</strong> <?php echo esc_html($status_label); ?></p>
                <p><strong>Last backend check:</strong> <?php echo esc_html($last_checked_at); ?></p>
                <p><strong>Latest backend note:</strong> <?php echo esc_html($last_error); ?></p>
            </div>

            <div>
                <h2>Webhook Details</h2>
                <p>RevenueGuard backend sends alerts back to WordPress using the read-only values below.</p>
                <p><strong>Webhook URL</strong></p>
                <input type="text" id="rg_webhook_url" class="large-text code" readonly value="<?php echo esc_attr($webhook_url); ?>">
                <p><strong>Webhook API Key</strong></p>
                <input type="text" id="rg_api_key" class="large-text code" readonly value="<?php echo esc_attr($api_key); ?>">
            </div>

            <div class="rg-note">
                <strong>How it works:</strong> Connect marks this site as active in the hosted backend. Disconnect pauses monitoring for this site only; it does not stop the backend service itself.
            </div>
        </div>
    </div>
</div>
