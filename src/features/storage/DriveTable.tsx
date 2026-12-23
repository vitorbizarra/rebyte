import { Meter } from "../../components/charts/Meter";
import { diskLevel, formatBytes, formatPercent, percentOf } from "../../lib/format";
import type { DriveInfo } from "../../types/system";

const KINDS: Record<DriveInfo["kind"], string | null> = { ssd: "SSD", hdd: "HDD", unknown: null };

export function DriveTable({ drives }: { drives: DriveInfo[] }) {
  if (drives.length === 0) return <p className="py-2 text-muted">No drives with storage were found.</p>;
  return (
    <table className="w-full text-left">
      <thead className="text-xs text-muted">
        <tr className="*:pb-2 *:font-normal">
          <th>Drive</th>
          <th>Usage</th>
          <th className="text-right">Used</th>
          <th className="text-right">Free</th>
          <th className="text-right">Capacity</th>
        </tr>
      </thead>
      <tbody>
        {drives.map((drive) => {
          const percent = percentOf(drive.usedBytes, drive.totalBytes);
          const details = [
            drive.label,
            drive.fileSystem,
            KINDS[drive.kind],
            drive.isRemovable ? "removable" : null,
          ].filter(Boolean);
          return (
            <tr key={drive.mountPoint} className="border-t border-line *:py-2 *:whitespace-nowrap">
              <td>
                <span className="font-medium">{drive.mountPoint}</span>{" "}
                <span className="ml-2 text-muted">{details.join(" · ")}</span>
              </td>
              <td>
                <Meter
                  label={`${drive.mountPoint} usage`}
                  percent={percent}
                  width={40}
                  level={diskLevel(percent)}
                />
                <span className="ml-2 inline-block w-9 text-right">{formatPercent(percent)}</span>
              </td>
              <td className="text-right">{formatBytes(drive.usedBytes)}</td>
              <td className="text-right">{formatBytes(drive.freeBytes)}</td>
              <td className="text-right text-muted">{formatBytes(drive.totalBytes)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
