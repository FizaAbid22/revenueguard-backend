<?php

if (!defined('ABSPATH')) {
    exit;
}

global $wpdb;

$table_name = $wpdb->prefix . 'rg_alerts';
$alerts = $wpdb->get_results("SELECT * FROM {$table_name} ORDER BY created_at DESC LIMIT 20");
$store_url = get_option('rg_store_url', '');
$backend_url = get_option('rg_backend_url', '');
$status_snapshot = RG_Settings::get_status_snapshot();
$connection_status = isset($status_snapshot['status']) ? (string) $status_snapshot['status'] : 'inactive';
$last_checked_at = !empty($status_snapshot['last_checked_at']) ? (string) $status_snapshot['last_checked_at'] : 'Not checked yet';
$last_error = !empty($status_snapshot['last_error']) ? (string) $status_snapshot['last_error'] : 'No recent backend errors';
$status_label = $connection_status === 'active' ? 'Monitoring Active' : ($connection_status === 'inactive' ? 'Monitoring Paused' : 'Attention Needed');
$latest_alert = !empty($alerts) ? $alerts[0] : null;
$latest_created = $latest_alert ? (string) $latest_alert->created_at : 'No alerts yet';
$latest_payload = $latest_alert && !empty($latest_alert->payload) ? json_decode($latest_alert->payload, true) : null;
$latest_ai_report = is_array($latest_payload) && !empty($latest_payload['ai_report']) && is_array($latest_payload['ai_report']) ? $latest_payload['ai_report'] : null;
?>

<div class="wrap rg-wrap">
    <div class="rg-hero">
        <div>
            <p class="rg-eyebrow">RevenueGuard AI</p>
            <h1>Monitoring Dashboard</h1>
            <p class="rg-subtitle">Rolling 24h versus previous 24h WooCommerce monitoring, delivered back into WordPress.</p>
        </div>
        <div class="rg-hero-status">
            <span class="rg-pill rg-pill-<?php echo esc_attr($connection_status); ?>"><?php echo esc_html($status_label); ?></span>
            <p><strong>Last backend check:</strong> <?php echo esc_html($last_checked_at); ?></p>
        </div>
    </div>

    <div class="rg-stats">
        <div class="rg-stat-card">
            <span class="rg-stat-label">Store</span>
            <strong><?php echo $store_url ? esc_html($store_url) : 'Not configured'; ?></strong>
        </div>
        <div class="rg-stat-card">
            <span class="rg-stat-label">Backend</span>
            <strong><?php echo $backend_url ? esc_html($backend_url) : 'Not configured'; ?></strong>
        </div>
        <div class="rg-stat-card">
            <span class="rg-stat-label">Alerts Stored</span>
            <strong><?php echo esc_html((string) count($alerts)); ?></strong>
        </div>
        <div class="rg-stat-card">
            <span class="rg-stat-label">Backend Health</span>
            <strong><?php echo esc_html($last_error === 'No recent backend errors' ? 'Healthy' : 'Check Status'); ?></strong>
        </div>
        <div class="rg-stat-card">
            <span class="rg-stat-label">Latest Alert</span>
            <strong><?php echo esc_html($latest_created); ?></strong>
        </div>
    </div>

    <div class="rg-grid rg-grid-dashboard">
        <div class="rg-card">
            <h2>Monitoring Overview</h2>
            <p><strong>Status:</strong> <?php echo esc_html($status_label); ?></p>
            <p><strong>Last backend check:</strong> <?php echo esc_html($last_checked_at); ?></p>
            <p><strong>Latest backend note:</strong> <?php echo esc_html($last_error); ?></p>
            <?php if ($latest_alert) : ?>
                <div class="rg-highlight">
                    <span class="rg-badge rg-<?php echo esc_attr(strtolower($latest_alert->severity)); ?>"><?php echo esc_html($latest_alert->severity); ?></span>
                    <h3><?php echo esc_html($latest_alert->metric_name); ?></h3>
                    <p><?php echo esc_html($latest_alert->message); ?></p>
                    <p><strong>Current:</strong> <?php echo esc_html((string) $latest_alert->current_value); ?> | <strong>Previous:</strong> <?php echo esc_html((string) $latest_alert->previous_value); ?></p>
                    <?php if ($latest_ai_report) : ?>
                        <div class="rg-ai-block">
                            <p class="rg-ai-label">AI Summary</p>
                            <p><?php echo esc_html((string) ($latest_ai_report['summary'] ?? '')); ?></p>

                            <?php if (!empty($latest_ai_report['likely_causes']) && is_array($latest_ai_report['likely_causes'])) : ?>
                                <p class="rg-ai-label">Likely Causes</p>
                                <ul class="rg-ai-list">
                                    <?php foreach ($latest_ai_report['likely_causes'] as $cause) : ?>
                                        <li><?php echo esc_html((string) $cause); ?></li>
                                    <?php endforeach; ?>
                                </ul>
                            <?php endif; ?>

                            <?php if (!empty($latest_ai_report['recommendations']) && is_array($latest_ai_report['recommendations'])) : ?>
                                <p class="rg-ai-label">Recommendations</p>
                                <ul class="rg-ai-list">
                                    <?php foreach ($latest_ai_report['recommendations'] as $recommendation) : ?>
                                        <li><?php echo esc_html((string) $recommendation); ?></li>
                                    <?php endforeach; ?>
                                </ul>
                            <?php endif; ?>
                        </div>
                    <?php endif; ?>
                </div>
            <?php else : ?>
                <p class="rg-empty">No alerts received yet. Once the backend detects a significant change, it will appear here.</p>
            <?php endif; ?>
        </div>

        <div class="rg-card">
            <h2>Recent Alerts</h2>

            <?php if (empty($alerts)) : ?>
                <p class="rg-empty">No alerts received yet.</p>
            <?php else : ?>
                <div class="rg-table-wrap">
                    <table class="widefat striped">
                        <thead>
                            <tr>
                                <th>Metric</th>
                                <th>Current</th>
                                <th>Previous</th>
                                <th>Change</th>
                                <th>Severity</th>
                                <th>AI Summary</th>
                                <th>Message</th>
                                <th>Created</th>
                            </tr>
                        </thead>
                        <tbody>
                            <?php foreach ($alerts as $alert) : ?>
                                <?php
                                $payload = !empty($alert->payload) ? json_decode($alert->payload, true) : null;
                                $ai_report = is_array($payload) && !empty($payload['ai_report']) && is_array($payload['ai_report']) ? $payload['ai_report'] : null;
                                $ai_summary = $ai_report['summary'] ?? 'Pending AI report';
                                ?>
                                <tr>
                                    <td><?php echo esc_html($alert->metric_name); ?></td>
                                    <td><?php echo esc_html((string) $alert->current_value); ?></td>
                                    <td><?php echo esc_html((string) $alert->previous_value); ?></td>
                                    <td><?php echo esc_html((string) $alert->change_percentage); ?>%</td>
                                    <td><span class="rg-badge rg-<?php echo esc_attr(strtolower($alert->severity)); ?>"><?php echo esc_html($alert->severity); ?></span></td>
                                    <td><?php echo esc_html((string) $ai_summary); ?></td>
                                    <td><?php echo esc_html($alert->message); ?></td>
                                    <td><?php echo esc_html($alert->created_at); ?></td>
                                </tr>
                            <?php endforeach; ?>
                        </tbody>
                    </table>
                </div>
            <?php endif; ?>
        </div>
    </div>
</div>
