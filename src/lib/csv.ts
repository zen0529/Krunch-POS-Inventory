export function csv(rows: (string | number)[][]) {
  return rows
    .map((row) =>
      row
        .map((value) => {
          let text = String(value);
          if (
            typeof value === 'string' &&
            /^[\s]*[=+\-@]/.test(text) &&
            !/^-?\d+(\.\d+)?$/.test(text)
          )
            text = `'${text}`;
          return `"${text.replaceAll('"', '""')}"`;
        })
        .join(','),
    )
    .join('\r\n');
}
