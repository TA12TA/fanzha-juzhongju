import { contacts } from '@/data/audio'
export function connection(number:string){
 return contacts[number]??(number.length<5?'invalid':'unanswered')
}
