import {test,expect,jest} from '@jest/globals';
import React,{useState} from 'react';
import {render,screen,fireEvent} from '@testing-library/react-native';
import {captureValid,dueLabel} from '../src/utils/dates';
import {CustomerPicker} from '../src/components/CustomerPicker';
test.each([['2026-11-25','Overdue · Due 25 Nov 2026'],['2026-11-26','Due today'],['2026-11-29','Due in 3 days']])('due label for %s',(date,expected)=>expect(dueLabel(date,'2026-11-26')).toBe(expected));
test('feedback requires a customer and nonblank summary',()=>{
 expect(captureValid('a','  ')).toBe(false);expect(captureValid('','Met the team')).toBe(false);expect(captureValid('a','Met the team')).toBe(true);
});
function Picker(){const [selected,select]=useState(''),[query,search]=useState('');return <CustomerPicker customers={[{id:'one',title:'Finance'}]} {...{selected,select,query,search}}/>;}
test('selection collapses the picker and Change reopens it',async()=>{
 await render(<Picker/>);await fireEvent.press(screen.getByRole('button',{name:'Finance'}));expect(screen.queryByLabelText('Search customers')).toBeNull();
 await fireEvent.press(screen.getByRole('button',{name:'Change customer'}));expect(screen.getByLabelText('Search customers')).toBeTruthy();
});
test('no-match state keeps the search field',async()=>{
 await render(<Picker/>);await fireEvent.changeText(screen.getByLabelText('Search customers'),'unknown');expect(screen.getByText('No matching customers')).toBeTruthy();expect(screen.getByDisplayValue('unknown')).toBeTruthy();
});

jest.mock('lucide-react-native',()=>({Inbox:()=>null,X:()=>null,Search:()=>null,ChevronRight:()=>null}));
