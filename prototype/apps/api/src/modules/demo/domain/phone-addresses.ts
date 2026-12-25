export interface NetworkAddress {
  readonly name: string
  readonly address: string
  readonly family: string
  readonly internal: boolean
}

/** Networks that exist only inside the laptop, such as Docker and virtual machines. */
const VIRTUAL = /^(?:docker|br-|veth|virbr|vmnet|vboxnet|tun|tap|tailscale|zt|wg)/u

/** The addresses that a phone on the same Wi-Fi can open, Wi-Fi first. */
export function phoneAddresses(networks: readonly NetworkAddress[], port: number): string[] {
  return networks
    .filter(({ family, internal, name }) => family === 'IPv4' && !internal && !VIRTUAL.test(name))
    .toSorted((a, b) => Number(b.name.startsWith('wl')) - Number(a.name.startsWith('wl')))
    .map(({ address }) => `http://${address}:${port}`)
}
