import { Tickets } from './Attractions';
import { Services } from './Services';
import { Directory } from './Directory';
import { Play, Events, Camera, Feed } from './Play';
import { PropertyMap, Homes } from './Housing';
import { Friends, Clubs, Messages, Safety } from './Social';
import { Bank, Market, Garage, Work } from './Commerce';
export const apps = {
  Tickets:'🎟️',
  Services:'🏬',
  Explore: '🧭',
  Play: '🎡',
  Events: '🎤',
  Camera: '📷',
  Feed: '📰',
  ID: '🪪',
  Map: '🗺️',
  Homes: '🏡',
  Friends: '🤝',
  Messages: '💬',
  Clubs: '🌴',
  Taxi: '🚕',
  Garage: '🛵',
  Bank: '🪙',
  Market: '🛍️',
  Jobs: '💼',
  Safety: '🛟',
};
export function Pages({ app, plot, choose, target }: { app: string; plot: number; choose: (n: number) => void; target?: string }) {
  switch (app) {
    case 'Tickets': return <Tickets/>;
    case 'Services':return <Services target={target}/>;
    case 'Explore':
      return <Directory />;
    case 'Play':
      return <Play target={target} />;
    case 'Events':
      return <Events />;
    case 'Camera':
      return <Camera />;
    case 'Feed':
      return <Feed />;
    case 'Map':
      return <PropertyMap plot={plot} choose={choose} />;
    case 'Homes':
      return <Homes plot={plot} />;
    case 'Friends':
      return <Friends key={target} initial={target} />;
    case 'Clubs':
      return <Clubs />;
    case 'Messages':
      return <Messages target={target} />;
    case 'Safety':
      return <Safety target={target} />;
    case 'Bank':
      return <Bank />;
    case 'Market':
      return <Market />;
    case 'Garage':
      return <Garage target={target} />;
    case 'Jobs':
    case 'Taxi':
      return <Work taxi={app === 'Taxi'} />;
  }
  return null;
}
