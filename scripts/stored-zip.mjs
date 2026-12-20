// Deterministic ZIP32: stored entries with a fixed DOS timestamp (1980-01-01),
// no platform-specific attributes or extra records.
const MAX_U16 = 0xffff;
const MAX_U32 = 0xffffffff;
const DOS_DATE = 33;

function crc32(data) {
  let crc = MAX_U32;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
  }
  return (crc ^ MAX_U32) >>> 0;
}

export function storedZip(entries) {
  if (entries.length > MAX_U16) throw Error('ZIP32 size limit');
  const chunks = [], central = [], names = new Set();
  let offset = 0, centralSize = 0;
  for (const [name, bytes] of entries) {
    if (typeof name !== 'string' || name.length > MAX_U16 || !/^[A-Za-z0-9._/-]+$/.test(name) ||
        name.split('/').some(part => part === '' || part === '.' || part === '..')) {
      throw Error('Invalid ZIP entry');
    }
    if (names.has(name)) throw Error('Duplicate ZIP entry: ' + name);
    names.add(name);

    const encoded = Buffer.from(name, 'utf8');
    const data = Buffer.from(bytes);
    const localSize = 30 + encoded.length + data.length;
    const directorySize = 46 + encoded.length;
    if (offset + localSize + centralSize + directorySize > MAX_U32) throw Error('ZIP32 size limit');

    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(DOS_DATE, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(encoded.length, 26);

    const directory = Buffer.alloc(46);
    directory.writeUInt32LE(0x02014b50, 0);
    directory.writeUInt16LE(20, 4);
    directory.writeUInt16LE(20, 6);
    directory.writeUInt16LE(DOS_DATE, 14);
    directory.writeUInt32LE(crc, 16);
    directory.writeUInt32LE(data.length, 20);
    directory.writeUInt32LE(data.length, 24);
    directory.writeUInt16LE(encoded.length, 28);
    directory.writeUInt32LE(offset, 42);
    chunks.push(local, encoded, data);
    central.push(directory, encoded);
    offset += localSize;
    centralSize += directorySize;
  }

  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...chunks, ...central, end]);
}
