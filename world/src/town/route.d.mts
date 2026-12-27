type Place={x:number;z:number;id:string};
export function itinerary<T extends Place>(now:number,places:T[]):{day:number;stops:T[]};
export function visit(stops:Place[],seen:string[],x:number,z:number):string[];
