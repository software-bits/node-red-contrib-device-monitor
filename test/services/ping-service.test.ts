import * as ping from 'ping';
import { networkInterfaces } from 'node:os';
import { PingService } from '../../services/ping-service';
import { IpAddress } from '../../entities/ipAddress';

jest.mock('ping');
jest.mock('node:os', () => ({ networkInterfaces: jest.fn() }));

describe('ping-service', () => {
  beforeEach(() => {
    jest.mocked(networkInterfaces).mockReturnValue({
      eth0: [{ family: 'IPv4', address: '192.168.1.10', internal: false,
        netmask: '255.255.255.0', mac: '00:00:00:00:00:00', cidr: '192.168.1.10/24' }],
    });
  });

  it('skips probing when no IPv4 interface is available', async () => {
    jest.mocked(networkInterfaces).mockReturnValue({});
    expect(await new PingService(1000).pingAllIPs()).toEqual([]);
    expect(ping.promise.probe).not.toHaveBeenCalled();
  });

  it('delegates pinging', async () => {
    const pingService = new PingService(1000);
    jest.spyOn(ping.promise, 'probe').mockImplementation(async (host: string) => ({
      inputHost: host,
      alive: true,
    }) as Awaited<ReturnType<typeof ping.promise.probe>>);
    await pingService.pingAllIPs();
    expect(networkInterfaces).toHaveBeenCalledTimes(1);
    expect(ping.promise.probe).toHaveBeenCalledTimes(255);
    const expectedPingHosts = Array.from({ length: 255 }, (_, i) => `192.168.1.${i + 1}`);
    expectedPingHosts.forEach((host) => {
      expect(ping.promise.probe).toHaveBeenCalledWith(host);
    });
  });
  it('returns array of IpAddress classes with alive hosts', async () => {
    const pingService = new PingService(1000);
    jest.spyOn(ping.promise, 'probe').mockImplementation(async (host: string) => ({
      inputHost: host,
      alive: true,
    }) as Awaited<ReturnType<typeof ping.promise.probe>>);
    const response = await pingService.pingAllIPs();
    response.forEach((entry) => {
      expect(entry).toBeInstanceOf(IpAddress);
      expect(entry.isAlive()).toStrictEqual(true);
    });
  });
  it('returns array of IpAddress classes with non-alive hosts', async () => {
    const pingService = new PingService(1000);
    jest.spyOn(ping.promise, 'probe').mockImplementation(async (host: string) => ({
      inputHost: host,
      alive: false,
    }) as Awaited<ReturnType<typeof ping.promise.probe>>);
    const response = await pingService.pingAllIPs();
    response.forEach((entry) => {
      expect(entry).toBeInstanceOf(IpAddress);
      expect(entry.isAlive()).toStrictEqual(false);
    });
  });
});