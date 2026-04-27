jQuery(function ($) {
    function renderStatus(type, message) {
        $('#rg_status')
            .removeClass('rg-error rg-success rg-neutral')
            .addClass(type)
            .text(message);
    }

    function syncConnectionState(state) {
        const isActive = state === 'active';
        $('#rg_save_settings')
            .prop('disabled', isActive)
            .toggleClass('button-primary', !isActive)
            .text(isActive ? 'Connected' : 'Connect Store');

        $('#rg_disconnect_settings')
            .prop('disabled', !isActive)
            .text(isActive ? 'Disconnect Store' : 'Disconnected');

        $('#rg_state_badge')
            .removeClass('rg-pill-active rg-pill-inactive rg-pill-error')
            .addClass(`rg-pill-${state === 'active' ? 'active' : (state === 'inactive' ? 'inactive' : 'error')}`)
            .text(isActive ? 'Monitoring Active' : (state === 'inactive' ? 'Monitoring Paused' : 'Attention Needed'));
    }

    function toggleButtons(disabled) {
        const activeState = $('#rg_settings_shell').data('connection-state');
        if (disabled) {
            $('#rg_save_settings, #rg_disconnect_settings').prop('disabled', true);
            return;
        }

        syncConnectionState(activeState);
    }

    $('#rg_save_settings').on('click', function () {
        const payload = {
            action: 'rg_save_settings',
            nonce: rgAjax.nonce,
            store_url: $('#rg_store_url').val(),
            backend_url: $('#rg_backend_url').val(),
            consumer_key: $('#rg_consumer_key').val(),
            consumer_secret: $('#rg_consumer_secret').val()
        };

        renderStatus('rg-neutral', 'Connecting store to RevenueGuard backend...');
        toggleButtons(true);

        $.post(rgAjax.ajaxUrl, payload)
            .done(function (response) {
                if (response.success) {
                    $('#rg_settings_shell').data('connection-state', 'active');
                    renderStatus('rg-success', response.data.message);
                    window.location.reload();
                } else {
                    renderStatus('rg-error', response.data?.message || 'Could not save settings.');
                }
            })
            .fail(function (xhr) {
                const message = xhr.responseJSON?.data?.message || 'Could not save settings.';
                renderStatus('rg-error', message);
            })
            .always(function () {
                toggleButtons(false);
            });
    });

    $('#rg_disconnect_settings').on('click', function () {
        renderStatus('rg-neutral', 'Pausing monitoring on the RevenueGuard backend...');
        toggleButtons(true);

        $.post(rgAjax.ajaxUrl, {
            action: 'rg_disconnect_settings',
            nonce: rgAjax.nonce
        })
            .done(function (response) {
                if (response.success) {
                    $('#rg_settings_shell').data('connection-state', 'inactive');
                    renderStatus('rg-success', response.data.message);
                    window.location.reload();
                } else {
                    renderStatus('rg-error', response.data?.message || 'Could not disconnect the store.');
                }
            })
            .fail(function (xhr) {
                const message = xhr.responseJSON?.data?.message || 'Could not disconnect the store.';
                renderStatus('rg-error', message);
            })
            .always(function () {
                toggleButtons(false);
            });
    });

    syncConnectionState($('#rg_settings_shell').data('connection-state'));
});
