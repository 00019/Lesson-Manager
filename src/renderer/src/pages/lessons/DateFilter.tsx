import FilterDropdown from './FilterDropdown'

interface Props {
    after: string
    before: string
    onAfter: (date: string) => void
    onBefore: (date: string) => void
}

function DateFilter({ after, before, onAfter, onBefore }: Props): React.JSX.Element {
    const bounds = [
        { id: 'after', label: 'On or after', value: after, onChange: onAfter },
        { id: 'before', label: 'On or before', value: before, onChange: onBefore }
    ]

    return (
        <FilterDropdown label={after || before ? 'Date: Restricted' : 'Date: Any'}>
            {bounds.map((bound) => (
                <fieldset className="filter-date" key={bound.id}>
                    <legend>{bound.label}</legend>
                    <label className="student-checkbox-row">
                        <input
                            type="radio"
                            checked={!bound.value}
                            onChange={() => bound.onChange('')}
                        />
                        No restriction
                    </label>
                    <input
                        type="date"
                        aria-label={`${bound.label} date`}
                        value={bound.value}
                        onChange={(event) => bound.onChange(event.target.value)}
                    />
                </fieldset>
            ))}
        </FilterDropdown>
    )
}

export default DateFilter
