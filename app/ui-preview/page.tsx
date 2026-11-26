import { notFound } from 'next/navigation';
import Workspace from '../workspace';

// Local-only design preview with sample data. Never available in production.
export default function UiPreview() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <Workspace signedIn={false} userName="Preview User" userEmail="preview@example.test" localLogin />;
}
