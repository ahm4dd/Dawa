import { describe, expect, it } from 'vitest'

import { phoneAddresses } from './phone-addresses.js'

const network = (name: string, address: string, family = 'IPv4', internal = false) => ({
  name,
  address,
  family,
  internal,
})

describe('addresses for phones', () => {
  it('offers Wi-Fi first and leaves out what a phone cannot reach', () => {
    const networks = [
      network('lo', '127.0.0.1', 'IPv4', true),
      network('docker0', '172.17.0.1'),
      network('enp3s0', '10.0.0.5'),
      network('wlp2s0', '192.168.1.7'),
      network('wlp2s0', 'fe80::1', 'IPv6'),
    ]
    expect(phoneAddresses(networks, 4000)).toEqual([
      'http://192.168.1.7:4000',
      'http://10.0.0.5:4000',
    ])
  })
})
