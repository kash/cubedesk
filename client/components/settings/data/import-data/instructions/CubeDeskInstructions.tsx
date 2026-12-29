import ImportSection from '@/components/settings/data/import-data/ImportSection';
import React from 'react';

export default function CubeDeskInstructions() {
	return (
		<div>
			<ImportSection title="How to export data from CubeDesk">
				<ol className="box-border list-decimal pl-[35px]">
					<li className="text-text text-[1.1rem] leading-[1.6rem] opacity-85">
						Navigate to the{' '}
						<a
							className="text-text underline opacity-70"
							href="/settings/data"
							target="_blank"
						>
							Settings → Data
						</a>{' '}
						page
					</li>
					<li className="text-text text-[1.1rem] leading-[1.6rem] opacity-85">
						Choose "Export data" → "CubeDesk backup" and save the file
					</li>
				</ol>
			</ImportSection>
		</div>
	);
}
