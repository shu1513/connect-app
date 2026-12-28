/**
 * ONLY FOR TESTS: the European Central Bank's daily file in its real shape, with the rates the examples of
 * plans/182-a-hosts-own-currency.md are counted with (part 13). The rates are made up; the shape is the real one.
 */
export const BANK_FILE = `<?xml version="1.0" encoding="UTF-8"?>
<gesmes:Envelope xmlns:gesmes="http://www.gesmes.org/xml/2002-08-01" xmlns="http://www.ecb.int/vocabulary/2002-08-01/eurofxref">
	<gesmes:subject>Reference rates</gesmes:subject>
	<gesmes:Sender>
		<gesmes:name>European Central Bank</gesmes:name>
	</gesmes:Sender>
	<Cube>
		<Cube time='2026-12-24'>
			<Cube currency='USD' rate='1.0695'/>
			<Cube currency='JPY' rate='173.21'/>
			<Cube currency='CZK' rate='24.335'/>
			<Cube currency='DKK' rate='7.4604'/>
			<Cube currency='GBP' rate='0.83718'/>
			<Cube currency='HUF' rate='391.05'/>
			<Cube currency='PLN' rate='4.2638'/>
			<Cube currency='RON' rate='5.0895'/>
			<Cube currency='SEK' rate='10.983'/>
			<Cube currency='CHF' rate='0.9352'/>
			<Cube currency='ISK' rate='146.5'/>
			<Cube currency='NOK' rate='11.7335'/>
			<Cube currency='TRY' rate='49.213'/>
			<Cube currency='AUD' rate='1.6412'/>
			<Cube currency='BRL' rate='6.1872'/>
			<Cube currency='CAD' rate='1.5021'/>
			<Cube currency='CNY' rate='7.6903'/>
			<Cube currency='HKD' rate='8.3201'/>
			<Cube currency='IDR' rate='17842.5'/>
			<Cube currency='ILS' rate='3.7213'/>
			<Cube currency='INR' rate='94.218'/>
			<Cube currency='KRW' rate='1531.8'/>
			<Cube currency='MXN' rate='20.451'/>
			<Cube currency='MYR' rate='4.6127'/>
			<Cube currency='NZD' rate='1.8204'/>
			<Cube currency='PHP' rate='62.418'/>
			<Cube currency='SGD' rate='1.4012'/>
			<Cube currency='THB' rate='35.927'/>
			<Cube currency='ZAR' rate='19.4136'/>
		</Cube>
	</Cube>
</gesmes:Envelope>`;
