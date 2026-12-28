import {City} from './City';
import {ZityLife,Safari} from './ZityLife';
import {FieldGuide} from "./FieldGuide";
import {Kerala} from './Kerala';
import {Locals,Trail} from './Community';
import {Delivery, Passport} from './PhoneExtras';
import { Tickets } from './Attractions';
import { Services } from './Services';
import { Directory } from './Directory';
import { Play, Events, Camera, Feed } from './Play';
import { PropertyMap, Homes } from './Housing';
import { Friends, Clubs, Messages, Safety } from './Social';
import { Bank } from './Bank';
import { Market, Garage, Work } from './Commerce';
export function Pages({ app, plot, choose, target }: { app: string; plot: number; choose: (n: number) => void; target?: string }) {
  switch (app) {
    case 'City':return <City target={target}/>;
    case 'Safari':return <Safari/>;
    case 'Zity Life':return <ZityLife key={target} start={target}/>;
    case 'Wildlife':return <FieldGuide/>;
    case 'Kerala':return <Kerala key={target} target={target}/>;
    case 'Locals':return <Locals target={target}/>;
    case 'Daily trail':return <Trail/>;
    case 'Passport':return <Passport/>;
    case 'Delivery':return <Delivery/>;
    case 'Tickets': return <Tickets target={target}/>;
    case 'Services':return <Services target={target}/>;
    case 'Explore':
      return <Directory initial={target} />;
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
      return <Market target={target}/>;
    case 'Garage':
      return <Garage target={target} />;
    case 'Jobs':
    case 'Taxi':
      return <Work key={app} target={target} taxi={app === 'Taxi'} />;
  }
  return null;
}
