import {EmailLogo} from '@/server/emails/EmailLayout';
import {EmailableUser} from '@/types/user';
import {
	Body,
	Button,
	Column,
	Container,
	Head,
	Heading,
	Html,
	Img,
	Preview,
	Row,
	Text,
} from '@react-email/components';
import React from 'react';

export interface AccountWarningEmailProps {
	user: EmailableUser;
	reason: string;
	rulesUrl: string;
}

const body: React.CSSProperties = {
	backgroundColor: '#f4f5f6',
	fontFamily: '"Helvetica Neue", Helvetica, Arial, sans-serif',
	margin: 0,
};

const heading: React.CSSProperties = {
	color: '#171719',
	fontSize: '22px',
	letterSpacing: '-0.45px',
	lineHeight: '28px',
	margin: 0,
};

const paragraph: React.CSSProperties = {
	color: '#36383e',
	fontSize: '16px',
	lineHeight: '25px',
	margin: '0 0 16px',
	overflowWrap: 'anywhere',
	wordBreak: 'break-word',
};

const button: React.CSSProperties = {
	backgroundColor: '#19191c',
	borderRadius: '9px',
	color: '#ffffff',
	fontSize: '15px',
	fontWeight: 600,
	lineHeight: '20px',
	marginTop: '8px',
	padding: '13px 20px',
	textAlign: 'center',
};

const mobile = `
	@media only screen and (max-width: 520px) {
		.outer { padding: 22px 8px 12px !important; }
		.title { padding: 18px 22px !important; }
		.title h1 { font-size: 19px !important; line-height: 24px !important; letter-spacing: -0.35px !important; }
		.message { padding: 24px 22px 28px !important; }
	}
`;

export default function AccountWarningEmail({user, reason, rulesUrl}: AccountWarningEmailProps) {
	const paragraphs = reason.replace(/\r\n?/g, '\n').split(/\n{2,}/);

	return (
		<Html lang="en">
			<Head>
				<style>{mobile}</style>
			</Head>
			<Preview>Please review this message from the CubeDesk team about your account.</Preview>
			<Body style={body}>
				<Row>
					<Column className="outer" style={{padding: '32px 12px'}}>
						<Container style={{maxWidth: '600px'}}>
							<Row>
								<Column align="center" style={{paddingBottom: '22px'}}>
									<EmailLogo width={130} />
								</Column>
							</Row>
							<Row>
								<Column
									className="title"
									style={{
										backgroundColor: '#fff1ba',
										borderRadius: '18px 18px 0 0',
										padding: '24px 36px',
									}}
								>
									<Heading as="h1" style={heading}>
										<Img
											src="https://cdn.cubedesk.io/static/images/account-warning.png"
											alt=""
											width="24"
											style={{
												display: 'inline',
												width: '1.1em',
												verticalAlign: '-0.2em',
												marginRight: '0.35em',
											}}
										/>
										Account warning
									</Heading>
								</Column>
							</Row>
							<Row style={{tableLayout: 'fixed'}}>
								<Column
									className="message"
									style={{
										backgroundColor: '#ffffff',
										borderRadius: '0 0 18px 18px',
										padding: '32px 36px 36px',
									}}
								>
									<Text style={{...paragraph, color: '#171719', fontWeight: 600}}>
										Hi {user.username || 'there'},
									</Text>
									{paragraphs.map((part, index) => (
										<Text key={index} style={paragraph}>
											{part.split('\n').map((line, i) => (
												<React.Fragment key={i}>
													{i > 0 && <br />}
													{line}
												</React.Fragment>
											))}
										</Text>
									))}
									<Button href={rulesUrl} style={button}>
										Review community rules
									</Button>
								</Column>
							</Row>
						</Container>
					</Column>
				</Row>
			</Body>
		</Html>
	);
}
