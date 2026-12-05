import { useParams } from 'react-router-dom';

export function BookingReviewPage() {
  const { slug } = useParams();
  return (
    <div className="flex flex-1 flex-col p-6">
      <h1 className="gs-title text-3xl">Review Booking: {slug}</h1>
    </div>
  );
}

export default BookingReviewPage;
