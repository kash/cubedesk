import {DialogTitle} from '@/components/ui/dialog';
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from '@/components/ui/select';
import {Switch} from '@/components/ui/switch';
import {setEventType, setSetting} from '@/db/settings/update';
import {getAllEventTypes} from '@/util/cubes/util';
import {useSettings} from '@/util/hooks/useSettings';
import {CheckCircle, SquaresFour, Timer} from 'phosphor-react';
import React from 'react';
import WelcomeCube from './WelcomeCube';

const featured = ['222', '333', '444', '555'];

export default function PuzzleStep() {
	const event = useSettings('event_type');
	const timer = useSettings('timer_type');
	const inspection = useSettings('inspection');
	const delay = useSettings('inspection_delay');
	const other = !featured.includes(event);

	function select(value: string) {
		if (timer === 'smart' && event !== value) setSetting('timer_type', 'keyboard');
		setEventType(value);
	}

	return (
		<>
			<DialogTitle className="welcome-title text-[clamp(26px,4.5vw,34px)] leading-[1.1] tracking-[-0.035em]">
				What do you solve?
			</DialogTitle>
			<p className="welcome-copy">Pick a starting puzzle. You can switch anytime.</p>
			<div className="mt-6 w-full max-w-[480px]">
				<div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
					{featured.map((id) => (
						<button
							key={id}
							className="welcome-option relative flex flex-col items-center gap-3 py-3 sm:py-4"
							aria-pressed={event === id}
							onClick={() => select(id)}
						>
							{event === id && (
								<CheckCircle
									weight="fill"
									size={18}
									className="absolute top-2 right-2 text-white"
								/>
							)}
							<WelcomeCube size={Number(id[0])} />
							{id[0]}×{id[0]}
						</button>
					))}
				</div>
				<Select value={other ? event : ''} onValueChange={select}>
					<SelectTrigger
						aria-label="More puzzles"
						className="mt-3 h-12 w-full rounded-2xl border-white/17 bg-white/3 px-4 text-[15px] font-medium text-white/90 shadow-none hover:bg-white/7 data-[selected=true]:border-[#ced4e2] data-[selected=true]:bg-white/10 data-[state=open]:border-white/50 [&>svg]:transition-transform data-[state=open]:[&>svg]:rotate-180"
						data-selected={other}
					>
						<span className="flex min-w-0 items-center gap-2.5">
							{other ? (
								<CheckCircle aria-hidden weight="fill" size={19} />
							) : (
								<SquaresFour aria-hidden weight="duotone" size={20} />
							)}
							<span className="truncate">
								<SelectValue placeholder="More puzzles" />
							</span>
						</span>
					</SelectTrigger>
					<SelectContent
						sideOffset={6}
						className="w-(--radix-select-trigger-width) rounded-2xl border-white/15 bg-[#191a20]/95 p-1 text-white shadow-2xl backdrop-blur-xl"
					>
						{getAllEventTypes()
							.filter(({id}) => !featured.includes(id))
							.map(({id, name}) => (
								<SelectItem
									key={id}
									value={id}
									className="min-h-10 rounded-xl px-3 pr-9 text-[15px] font-medium text-white/85 data-[highlighted]:bg-white/15 data-[highlighted]:text-white data-[state=checked]:bg-white/10 [&>span:first-child]:truncate"
								>
									{name}
								</SelectItem>
							))}
					</SelectContent>
				</Select>
				<label className="mt-5 flex cursor-pointer items-center justify-center gap-2 text-[15px] text-white/90">
					<Timer size={19} /> {delay}-second inspection
					<Switch
						className="ml-2 data-[state=checked]:bg-slate-300 data-[state=unchecked]:bg-white/25"
						checked={inspection}
						onCheckedChange={(value) => setSetting('inspection', value)}
					/>
				</label>
			</div>
		</>
	);
}
