import { Button, Loader, Radio, TextInput } from '@mantine/core'
import { useId, useState } from 'react'

import { Question } from '@/components/confirm-sheet'
import { ErrorNotice } from '@/components/error-notice'
import { MedicineCard } from '@/components/medicine-card'
import { MedicineName } from '@/components/medicine-name'
import { MedicineSearch } from '@/components/medicine-search'
import { Sheet } from '@/components/sheet'
import { useRecordRecall } from '@/features/admin/hooks/use-recalls'
import { useMedicine } from '@/hooks/use-medicines'
import { useNow } from '@/hooks/use-now'
import { dateKey } from '@/lib/format'
import { useTexts } from '@/lib/i18n'

import type { Medicine } from '@dawa/contracts'
import type { ReactNode } from 'react'

interface RecallSheetProps {
  readonly opened: boolean
  readonly onClose: () => void
}

/** First which medicine exactly, then which packs, and who says so (FR-ADM-040). */
export function RecallSheet({ opened, onClose }: RecallSheetProps): ReactNode {
  const { t } = useTexts()
  const [foundId, setFoundId] = useState<string>()
  const [medicine, setMedicine] = useState<Medicine>()
  const again = (): void => {
    setFoundId(undefined)
    setMedicine(undefined)
  }
  // Whoever opens it again must not record a recall for the medicine of the time before.
  const close = (): void => {
    onClose()
    again()
  }
  return (
    <Sheet title={t('recall.new')} opened={opened} onClose={close}>
      {medicine ? (
        <RecallForm medicine={medicine} onOther={again} onDone={close} />
      ) : (
        <div className="pickup">
          {foundId ? (
            <ExactMedicine medicineId={foundId} onOther={again} onChoose={setMedicine} />
          ) : (
            <MedicineSearch onFound={setFoundId} />
          )}
        </div>
      )}
    </Sheet>
  )
}

interface ExactMedicineProps {
  readonly medicineId: string
  readonly onOther: () => void
  readonly onChoose: (medicine: Medicine) => void
}

/** The exact strength and form. Another strength is another medicine. */
function ExactMedicine({ medicineId, onOther, onChoose }: ExactMedicineProps): ReactNode {
  const { t } = useTexts()
  const { data, error } = useMedicine(medicineId)
  return (
    <>
      <ErrorNotice error={error} />
      {data || error ? null : <Loader aria-label={t('app.loading')} />}
      {data ? (
        <Radio.Group
          aria-label={t('medicine.choose')}
          value=""
          onChange={(id) => {
            const chosen = data.lines.find((line) => line.id === id)
            if (chosen) onChoose(chosen)
          }}
          className="lines"
        >
          <p>
            <strong>
              <bdi>{data.title}</bdi>
            </strong>
          </p>
          <div className="rows">
            {data.lines.map((line, index) => (
              <MedicineCard key={line.id} line={line} title={data.title} isStop={index === 0} />
            ))}
          </div>
        </Radio.Group>
      ) : null}
      <button type="button" className="text-button" onClick={onOther}>
        {t('recall.other')}
      </button>
    </>
  )
}

interface RecallFormProps {
  readonly medicine: Medicine
  readonly onOther: () => void
  readonly onDone: () => void
}

const SCOPES = ['some', 'all'] as const
const field = { input: 'field', label: 'field__label' }

function RecallForm({ medicine, onOther, onDone }: RecallFormProps): ReactNode {
  const { t } = useTexts()
  const record = useRecordRecall()
  const packsId = useId()
  // Nothing is chosen for the administrator: "all" takes the medicine away from every patient.
  const [scope, setScope] = useState<(typeof SCOPES)[number]>()
  const [brand, setBrand] = useState('')
  const [batch, setBatch] = useState('')
  const [authority, setAuthority] = useState('')
  const [reference, setReference] = useState('')
  const today = dateKey(useNow())
  // Empty: a wrong date could not be corrected.
  const [issuedOn, setIssuedOn] = useState('')
  const [isAsking, setIsAsking] = useState(false)
  const isSome = scope === 'some'
  const isComplete =
    (scope === 'all' || (isSome && `${brand}${batch}`.trim() !== '')) &&
    authority.trim().length > 1 &&
    reference.trim() !== '' &&
    issuedOn !== ''
  const textOf = (text: string): string | null => (isSome && text.trim() !== '' ? text : null)
  const send = (): void =>
    record.mutate(
      {
        medicineId: medicine.id,
        brand: textOf(brand),
        batch: textOf(batch),
        authority,
        reference,
        issuedOn,
      },
      { onSuccess: onDone },
    )
  if (isAsking) {
    return (
      <Question
        text={t('recall.allAsk', {
          medicine: [medicine.name, medicine.strength].filter(Boolean).join(' '),
        })}
        yes={t('recall.allYes')}
        busy={record.isPending}
        error={record.error}
        onYes={send}
        onClose={() => setIsAsking(false)}
      />
    )
  }
  return (
    <form
      className="pickup"
      onSubmit={(event) => {
        event.preventDefault()
        if (isSome) send()
        else setIsAsking(true)
      }}
    >
      <div className="card card--line">
        <MedicineName medicine={medicine} />
      </div>
      <p className="soft">{t('recall.forms')}</p>
      <button type="button" className="text-button" onClick={onOther}>
        {t('recall.other')}
      </button>
      <p id={packsId} className="field__label">
        {t('recall.which')}
      </p>
      <div className="kinds" role="group" aria-labelledby={packsId}>
        {SCOPES.map((each) => (
          <button
            key={each}
            type="button"
            className="kind"
            aria-pressed={scope === each}
            onClick={() => setScope(each)}
          >
            {t(each === 'some' ? 'recall.some' : 'recall.all')}
          </button>
        ))}
      </div>
      <p className="soft" role="status">
        {scope ? t(isSome ? 'recall.someHint' : 'recall.allHint') : null}
      </p>
      {isSome ? (
        <>
          <TextInput
            size="lg"
            autoComplete="off"
            maxLength={60}
            classNames={field}
            dir={brand ? 'auto' : undefined}
            label={t('recall.brand')}
            value={brand}
            onChange={({ currentTarget }) => setBrand(currentTarget.value)}
          />
          <TextInput
            size="lg"
            autoComplete="off"
            maxLength={30}
            classNames={field}
            dir={batch ? 'ltr' : undefined}
            label={t('recall.batch')}
            value={batch}
            onChange={({ currentTarget }) => setBatch(currentTarget.value)}
          />
        </>
      ) : null}
      <TextInput
        size="lg"
        autoComplete="off"
        maxLength={80}
        classNames={field}
        dir={authority ? 'auto' : undefined}
        label={t('recall.authority')}
        value={authority}
        onChange={({ currentTarget }) => setAuthority(currentTarget.value)}
      />
      <TextInput
        size="lg"
        autoComplete="off"
        maxLength={60}
        classNames={field}
        dir={reference ? 'auto' : undefined}
        label={t('recall.reference')}
        value={reference}
        onChange={({ currentTarget }) => setReference(currentTarget.value)}
      />
      <TextInput
        size="lg"
        type="date"
        max={today}
        classNames={field}
        label={t('recall.date')}
        value={issuedOn}
        onChange={({ currentTarget }) => setIssuedOn(currentTarget.value)}
      />
      <ErrorNotice error={record.error} />
      <Button
        size="lg"
        type="submit"
        className="danger"
        loading={record.isPending}
        disabled={!isComplete}
      >
        {t('recall.record')}
      </Button>
    </form>
  )
}
