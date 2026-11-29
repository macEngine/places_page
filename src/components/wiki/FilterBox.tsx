import { Sidebox } from './Sidebox';
import { TagMultiSelect } from '../TagMultiSelect';

/** The Filter sidebox: a "Tags" (any-of) and a "Not Tags" (none-of) dropdown. */
export function FilterBox({
  options,
  required,
  setRequired,
  excluded,
  setExcluded,
}: {
  options: [string, number][];
  required: string[];
  setRequired: (next: string[]) => void;
  excluded: string[];
  setExcluded: (next: string[]) => void;
}) {
  return (
    <Sidebox title="Filter" bodyClass="filter">
      <div className="fl">Tags:</div>
      <TagMultiSelect options={options} selected={required} onChange={setRequired} />
      <div className="fl">Not Tags:</div>
      <TagMultiSelect options={options} selected={excluded} onChange={setExcluded} />
    </Sidebox>
  );
}
