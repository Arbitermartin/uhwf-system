// import { Link, useLocation, useSearchParams } from 'react-router-dom'
// import PaymentsTab from './finance/PaymentsTab'
// import ReportTab from './finance/ReportTab'

// type Tab = 'payments' | 'report'

// // Payments and donations, for the administrators and the employees who look after the money.
// // The same page is used under /admin/payments and /employee/payments.
// const FinancePage = () => {
//     const [params] = useSearchParams()
//     const { pathname } = useLocation()
//     const tab: Tab = params.get('tab') === 'report' ? 'report' : 'payments'

//     return (
//         <div className="mx-auto max-w-6xl space-y-4">
//             <div>
//                 <h1 className="text-2xl font-bold text-green-950">Payments and donations</h1>
//                 <p className="text-sm text-gray-500">
//                     Check the payment details that members, students and donors send, issue receipts, and see how much came in.
//                 </p>
//             </div>

//             <nav className="flex gap-2 border-b border-gray-200" aria-label="Payments">
//                 {(
//                     [
//                         { key: 'payments', label: 'Payments' },
//                         { key: 'report', label: 'Financial report' },
//                     ] as const
//                 ).map((t) => (
//                     <Link
//                         key={t.key}
//                         to={`${pathname}?tab=${t.key}`}
//                         aria-current={tab === t.key ? 'page' : undefined}
//                         className={`-mb-px border-b-2 px-5 py-2.5 text-sm font-semibold ${tab === t.key ? 'border-amber-400 text-green-950' : 'border-transparent text-gray-500 hover:text-green-900'
//                             }`}
//                     >
//                         {t.label}
//                     </Link>
//                 ))}
//             </nav>

//             {tab === 'payments' ? <PaymentsTab /> : <ReportTab />}
//         </div>
//     )
// }

// export default FinancePage

import { Link, useLocation, useSearchParams } from 'react-router-dom'
import InstructionsTab from './finance/InstructionsTab'
import PaymentsTab from './finance/PaymentsTab'
import ReportTab from './finance/ReportTab'

type Tab = 'payments' | 'report' | 'instructions'

// Payments and donations, for the administrators and the employees who look after the money.
// The same page is used under /admin/payments and /employee/payments.
const FinancePage = () => {
    const [params] = useSearchParams()
    const { pathname } = useLocation()
    const asked = params.get('tab')
    const tab: Tab = asked === 'report' || asked === 'instructions' ? asked : 'payments'

    return (
        <div className="mx-auto max-w-6xl space-y-4">
            <div>
                <h1 className="text-2xl font-bold text-green-950">Payments and donations</h1>
                <p className="text-sm text-gray-500">
                    Check the payment details that members, students and donors send, issue receipts, and see how much came in.
                </p>
            </div>

            <nav className="flex gap-2 border-b border-gray-200" aria-label="Payments">
                {(
                    [
                        { key: 'payments', label: 'Payments' },
                        { key: 'report', label: 'Financial report' },
                        { key: 'instructions', label: 'How to pay' },
                    ] as const
                ).map((t) => (
                    <Link
                        key={t.key}
                        to={`${pathname}?tab=${t.key}`}
                        aria-current={tab === t.key ? 'page' : undefined}
                        className={`-mb-px border-b-2 px-5 py-2.5 text-sm font-semibold ${tab === t.key ? 'border-amber-400 text-green-950' : 'border-transparent text-gray-500 hover:text-green-900'
                            }`}
                    >
                        {t.label}
                    </Link>
                ))}
            </nav>

            {tab === 'payments' && <PaymentsTab />}
            {tab === 'report' && <ReportTab />}
            {tab === 'instructions' && <InstructionsTab />}
        </div>
    )
}

export default FinancePage
