export function Art({ index }: { index: number }) {
  const i = index % 5;
  const [ink, color, soft, extra] = [
    ['#093e36', '#1a907e', '#b7e1d3', '#ffba5f'],
    ['#4f3825', '#e7884b', '#fad3aa', '#327063'],
    ['#093e36', '#277566', '#bcdcc7', '#ffba4c'],
    ['#093e36', '#146859', '#f6d6a3', '#d28426'],
    ['#123f47', '#147b76', '#b3dcd9', '#f7b34d'],
  ][i];
  return (
    <svg
      viewBox="0 0 360 155"
      aria-hidden="true"
      className="drawing"
      fill="none"
      stroke={ink}
      strokeWidth="2.3"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <g stroke="none" fill={soft}>
        <ellipse cx="180" cy="86" rx="103" ry="59" />
        <ellipse cx="181" cy="134" rx="109" ry="7" />
      </g>
      <path
        d="M58 89q17-14 8-22t-5 14q3 16 26 15m182-32q25-23 33-7t-16 0q-5-14 23-23"
        stroke={color}
        strokeWidth="1.8"
        strokeDasharray="4 6"
      />
      <g fill={extra} stroke="none">
        <path d="M81 33q2 13 13 14-11 2-13 14-2-12-13-14 11-1 13-14M282 91q2 12 12 13-10 2-12 13-2-11-12-13 10-1 12-13M239 12l3 7 7 2-7 3-3 8-3-8-6-3 6-2Z" />
      </g>
      {i === 4 ? (
        <g>
          <g transform="rotate(-8 177 83)">
            <rect x="112" y="42" width="137" height="86" rx="5" fill={color} />
            <rect x="107" y="36" width="137" height="86" rx="5" fill="#fffdf3" />
            <path d="M121 53h39m-39 8h25M121 77h19v25h-19zM130 77v25m-9-13h19m-18 20h51" />
            <path d="M165 108h62M196 57v52" strokeDasharray="4 5" stroke={color} />
            <path d="m170 77 25-14 25 14v22l-25 13-25-13Z" fill={soft} />
            <path d="m170 77 25 14 25-14-25-14Z" fill={extra} />
            <path d="M195 91v21" />
          </g>
          <path d="M177 44v-5a17 17 0 1 1 24 0v5Z" fill={extra} />
          <path d="M180 45v6h18v-6m-15 11h12m-6-12V33l-5-6m5 6 5-6m-30 0h-5m54 0h6m-51-14-5-5m46 5 5-5" />
          <path d="m216 117 40-52 11 8-40 52-16 7Z" fill={extra} />
          <path d="m216 117 11 8-16 7Z" fill="#fff" />
          <path d="m251 72 11 8" />
        </g>
      ) : i === 3 ? (
        <g>
          <path d="M103 107h154v12q-3 9-17 9H120q-15 0-17-9Z" fill={color} />
          <rect x="113" y="33" width="134" height="78" rx="6" fill="#fffdfa" />
          <path d="M120 101V40H240V101Z" fill="#dff3eb" />
          <path d="M181 93q-24-9-47-4V53q23-5 47 6 24-11 47-6v36q-23-5-47 4Z" fill="#fff" />
          <path d="M181 59v34m-38-29 28 3m-28 6 21 3m27-9 27-3m-27 12 21-3" />
          <circle cx="236" cy="40" r="20" fill="#f6bf7a" />
          <path d="m227 40 6 6 12-13" strokeWidth="4" />
          <path d="M162 112h36" stroke="#fff" />
        </g>
      ) : i === 0 ? (
        <>
          <g transform="rotate(-8 150 72)">
            <path
              fill={color}
              d="M114 28h75q16 0 16 16v37q0 15-16 15h-42l-29 20 3-20h-7q-16 0-16-15V44q0-16 16-16Z"
            />
            <path d="M120 49h59m-59 13h37" stroke="white" strokeWidth="5" />
          </g>
          <g transform="rotate(6 209 85)">
            <path
              fill="#fffef6"
              d="M178 58h67q14 0 14 14v32q0 14-14 14h-6l3 16-23-16h-41q-15 0-15-14V72q0-14 15-14Z"
            />
            <circle fill={extra} cx="189" cy="88" r="5" />
            <circle fill={extra} cx="211" cy="88" r="5" />
            <circle fill={extra} cx="233" cy="88" r="5" />
          </g>
          <path d="m211 39 5-12m5 17 11-7M101 114l-11 5m12 2-7 10" />
        </>
      ) : i === 1 ? (
        <>
          <g transform="rotate(-9 174 78)">
            <rect x="126" y="23" width="93" height="113" rx="7" fill={color} />
            <rect x="119" y="17" width="93" height="113" rx="7" fill="#fffdfa" />
            <circle cx="144" cy="44" r="14" fill={soft} />
            <circle cx="144" cy="40" r="5" fill={ink} />
            <path d="M134 53q10-15 20 0" fill={ink} />
            <path d="M168 37h30m-30 11h20m-53 21h61m-61 12h49m-49 12h55m-55 13h28" strokeWidth="3" />
          </g>
          <g transform="rotate(33 223 86)">
            <path d="M214 49h18v69l-9 17-9-17Z" fill="#ffbb50" />
            <path d="m214 118 9 17 9-17Z" fill="#fff7e4" />
            <path d="M214 49V38q8-6 18 0v11Zm0 7h18m-9 3v56" fill={color} />
          </g>
          <circle cx="118" cy="106" r="19" fill={extra} />
          <path d="m109 106 6 6 12-13" stroke="white" strokeWidth="4" />
        </>
      ) : (
        <>
          <g transform="rotate(-7 179 90)">
            <rect x="113" y="54" rx="8" width="131" height="80" fill={color} />
            <path d="M113 60l63 47 68-47" fill="#99cdae" />
            <path d="M115 131l48-39m78 39-47-39" />
            <path d="M131 73V33q0-6 7-6h81q6 0 6 6v40l-49 34Z" fill="#fffefa" />
            <path d="M147 45h49m-49 13h62m-62 13h33" stroke={color} strokeWidth="4" />
          </g>
          <path d="m205 54 61-33-17 57-15-18-11 10-1-15Z" fill={extra} />
          <path d="m223 70 2-14 41-35-32 39" fill="#ffe19e" />
          <path d="m101 56-9-8m15-2-4-11m147 73 13 2m-14 7 7 6" />
        </>
      )}
    </svg>
  );
}
