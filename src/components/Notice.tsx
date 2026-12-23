import { CheckCircleIcon, InfoIcon, WarningCircleIcon } from '@phosphor-icons/react'
import './Notice.css'

export type NoticeContent = { tone: 'error' | 'info' | 'success'; text: string }

const icons = { error: WarningCircleIcon, info: InfoIcon, success: CheckCircleIcon }

/** Always rendered, so screen readers announce the message when it appears. */
export function Notice({ notice }: { notice: NoticeContent | null }) {
  const Icon = notice && icons[notice.tone]
  return (
    <div className="notice" role="status" data-tone={notice?.tone}>
      {notice && Icon && (
        <p>
          <Icon weight="fill" aria-hidden="true" />
          {notice.text}
        </p>
      )}
    </div>
  )
}
