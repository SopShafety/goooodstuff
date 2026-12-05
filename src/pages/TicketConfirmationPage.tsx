import { useParams } from 'react-router-dom';

export function TicketConfirmationPage() {
  const { id } = useParams();
  return (
    <div className="flex flex-1 flex-col p-6">
      <h1 className="gs-title text-3xl">Ticket: {id}</h1>
    </div>
  );
}

export default TicketConfirmationPage;
