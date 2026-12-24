import { startBrowserDhcp } from './dhcp.js';
import { frogFindAvailable, openFrogFindLan } from './frogfind-lan.js';

const channelName = 'pcem-web.lan.v1';

export function serveBrowserLan() {
    const available = frogFindAvailable();
    const bridge = async () => await available ? openFrogFindLan : undefined;
    let stop = startBrowserDhcp(channelName, bridge);
    addEventListener('pagehide', () => stop());
    addEventListener('pageshow', event => {
        if (event.persisted) stop = startBrowserDhcp(channelName, bridge);
    });
    return available;
}

// PCem's local transport shares raw Ethernet frames with other tabs on this origin.
export function connectBrowserLan(bus) {
    if (!window.BroadcastChannel) return () => {};
    const channel = new BroadcastChannel(channelName);
    const transmit = frame => channel.postMessage(new Uint8Array(frame));
    bus.register('net0-send', transmit);
    channel.addEventListener('message', ({ data }) => {
        if (data instanceof Uint8Array && data.length >= 14 && data.length <= 1518) {
            bus.send('net0-receive', data);
        }
    });
    return () => {
        bus.unregister('net0-send', transmit);
        channel.close();
    };
}
