import { useLocalStorage } from '@mantine/hooks'

/** "Fewer effects": a choice for people who do not want glass and movement, or have a slow phone. */
export const useCalm = (): [boolean, (calm: boolean) => void] => {
  const [calm, setCalm] = useLocalStorage({
    key: 'dawa.calm',
    defaultValue: false,
    getInitialValueInEffect: false,
  })
  return [calm, setCalm]
}
