// SMS India Hub address. When the VPS cannot reach the gateway directly, set
// SMS_INDIA_HUB_RELAY_URL to the Cloudflare Worker origin (deploy/sms-relay-worker.js);
// unset = direct gateway, exactly as before.
export const smsGatewayUrl = (path) => {
    const relay = String(process.env.SMS_INDIA_HUB_RELAY_URL || '').trim().replace(/\/+$/, '');
    return `${relay || 'http://cloud.smsindiahub.in'}${path}`;
};
