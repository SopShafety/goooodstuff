import { useParams } from 'react-router-dom';

export function BookingDatePage() {
  const { slug } = useParams();
  return (
    <div className="flex flex-1 flex-col p-6">
      <h1 className="gs-title text-3xl">Select Date &amp; Time: {slug}</h1>
    </div>
  );
}

export default BookingDatePage;
