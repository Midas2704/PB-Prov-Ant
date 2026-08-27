export const formatCLP = (v?: string | number) => {
  if (v === undefined || v === null) return '$0';
  const num = typeof v === 'string' ? parseFloat(v) : v;
  return new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' }).format(num);
};

export const formatDate = (iso?: string) => {
  if (!iso) return '-';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('es-CL');
};
