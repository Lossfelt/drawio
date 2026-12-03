/**
 * Copyright (c) 2006-2026, JGraph Ltd
 *
 * Private ArchiMate 4 fork: adds a short description of what an ArchiMate 4
 * element is and what it is used for to the hover preview of sidebar entries
 * and Shape Picker entries. The descriptions are summaries in our own words of
 * the ArchiMate 4 Specification (C260), not quotations.
 */
(function()
{
	var info = {
		common: {
			role: ['Role', 'A position or responsibility that an actor, component, node or other active structure element takes on when it performs behavior. Use it to separate who does something from the capacity in which they do it.'],
			collab: ['Collaboration', 'Several active structure elements or roles working together to perform behavior none of them performs alone. Need not be a permanent unit like a department.'],
			path: ['Path', 'A logical link through which active structure elements exchange information, data, energy or material. A communication or distribution network can realize it physically.'],
			serv: ['Service', 'Behavior offered to the environment, described by what it provides rather than how. Realized by internal behavior and offered through an interface.'],
			proc: ['Process', 'Behavior grouped by sequence towards a result, typically named verb + noun ("Handle claim"). Use a function instead when behavior is grouped by required skills or resources.'],
			func: ['Function', 'Behavior grouped by a chosen criterion such as required skills, resources or competence, typically named as a noun ("Customer management"). It has no fixed order.'],
			event: ['Event', 'Something that happens at a point in time, such as a state change. It has no duration, triggers or is triggered by behavior, and is typically named in the perfect tense ("Claim received").'],
			grouping: ['Grouping', 'Collects concepts that belong together by some common characteristic, through aggregation or composition. A model element, not a view.'],
			location: ['Location', 'A place or position where structure elements are located or behavior is performed. It can be physical or logical.']
		},
		motivation: {
			role: ['Stakeholder', 'The perspective from which someone, such as an actor or role, looks at the effects of the architecture. Stakeholders have interests and concerns that drivers and goals address.'],
			driver: ['Driver', 'An internal or external condition that motivates the organization to set goals and make changes, for example a regulation, a market trend or customer satisfaction.'],
			assess: ['Assessment', 'The result of analysing the state of the enterprise with respect to a driver, for example a strength, weakness, opportunity or threat.'],
			goal: ['Goal', 'A high-level intention or desired end state, usually qualitative ("Improve customer satisfaction"). A goal is what you want; an outcome is what you get.'],
			outcome: ['Outcome', 'An end result or effect, often measurable and time-bound ("10% fewer complaints in 2027"). It can also be an undesired result.'],
			principle: ['Principle', 'A general property that applies to every system in a given context. Broader than a requirement and usually realized by several requirements.'],
			requirement: ['Requirement', 'A property that a specific system described by the architecture must have. Realized or influenced by core, strategy or implementation elements. Replaces Constraint from ArchiMate 3.'],
			meaning: ['Meaning', 'The interpretation or knowledge that a concept carries in a particular context, typically from a stakeholder\'s point of view.'],
			amValue: ['Value', 'The relative worth, usefulness or importance of a concept for someone. It can be negative for one stakeholder and positive for another.']
		},
		strategy: {
			resource: ['Resource', 'An asset the enterprise owns or can draw on, such as people, money, information or equipment. Realized by active or passive structure elements.'],
			capability: ['Capability', 'What the enterprise or a system is able to do, independent of how it is organized. Realized by core behavior; named as a noun ("Risk management").'],
			valueStream: ['Value Stream', 'A sequence of activities that creates an overall result for a customer or stakeholder, seen from the value perspective rather than as a task flow. Usually realized by processes.'],
			course: ['Course of Action', 'An approach or plan for configuring capabilities and resources to reach a goal, as a long-term strategy or a short-term tactic.']
		},
		business: {
			actor: ['Business Actor', 'A business entity that can perform behavior, such as a person, department, company or a generic "Customer". Assign roles to it to show its responsibilities.'],
			interface: ['Business Interface', 'A point of access through which a business actor or role offers services, for example a counter, web site or phone line.'],
			passive: ['Business Object', 'A business concept or information type that behavior works on, such as "Invoice" or "Claim". Can be realized by a data object or material.'],
			product: ['Product', 'A coherent package of services and passive structure elements offered as a whole to customers, internal or external. A composite element.']
		},
		application: {
			comp: ['Application Component', 'A modular, replaceable unit of application functionality, such as an application, module or microservice. Model its behavior with assigned functions, processes or services.'],
			interface: ['Application Interface', 'A point of access through which an application component offers services, either to users (GUI) or to other components (API).'],
			passive: ['Data Object', 'Data structured for automated processing, such as a customer record. Can realize a business object and be realized by an artifact.']
		},
		technology: {
			node: ['Node', 'A generic IT or physical structure that hosts or interacts with other structures, for example a server made of a device and system software.'],
			interface: ['Technology Interface', 'A point of access through which a node, device, system software, equipment or facility offers technology services, for example a protocol endpoint.'],
			device: ['Device', 'IT hardware, possibly virtualized, used for processing or storage, such as a server, laptop or phone.'],
			sysSw: ['System Software', 'Software that provides an environment for storing and running other software or data, such as an operating system, database system or container runtime.'],
			equipment: ['Equipment', 'A physical machine, tool, instrument or livestock used in operations. The main element for operational, non-IT technology.'],
			facility: ['Facility', 'A physical structure or environment, such as a factory, laboratory or data centre, where equipment and other elements are housed or used.'],
			netw: ['Communication Network', 'IT infrastructure that transmits and routes data, such as a LAN, WAN or Wi-Fi. Realizes a path physically.'],
			distribution: ['Distribution Network', 'A physical network that transports material or energy, such as a road, pipeline or power grid. Realizes a path physically.'],
			artifact: ['Artifact', 'A piece of data used or produced by software development or IT operation, such as a file, executable, message or table. Can realize a data object or software.'],
			material: ['Material', 'Tangible physical matter or energy, such as raw materials, products or fuel. Can realize a business object or equipment.']
		},
		implementation: {
			workPackage: ['Work Package', 'A one-off series of actions with a defined result, time and resources, such as a project, programme or sprint.'],
			deliverable: ['Deliverable', 'A result of a work package, such as a report, system or contract. It can realize elements of the architecture and requirements.'],
			plateau: ['Plateau', 'A relatively stable state of the architecture during a limited period, such as a baseline, transition or target architecture. Aggregates the elements that belong to it.']
		},
		junction: {
			and: ['And Junction', 'Combines relationships of the same type, meaning that all connected paths apply together.'],
			or: ['Or Junction', 'Combines relationships of the same type, meaning that one or more of the connected paths apply, for example a choice in a process.']
		}
	};

	var specializationOf = {Role: 'role', Collaboration: 'collab', Service: 'serv',
		Process: 'proc', Function: 'func', Event: 'event'};

	function getStyleValue(style, key)
	{
		var match = new RegExp('(?:^|;)' + key + '=([^;]*)').exec(style);

		return (match != null) ? match[1] : null;
	}

	/**
	 * Returns [name, description] for the ArchiMate 4 element in the given
	 * cells, or null if the cells are not exactly one ArchiMate 4 element.
	 */
	function getArchimate4ElementInfo(cells)
	{
		if (cells == null || cells.length != 1 || cells[0] == null || !cells[0].vertex)
		{
			return null;
		}

		var style = cells[0].style || '';
		var junction = getStyleValue(style, 'archimate4Junction');

		if (junction != null)
		{
			return info.junction[junction] || null;
		}

		if (style.indexOf('archimate4') < 0)
		{
			return null;
		}

		var domain = getStyleValue(style, 'archiDomain');
		var appType = getStyleValue(style, 'appType');
		var entry = (info[domain] != null) ? info[domain][appType] : null;
		var spec = getStyleValue(style, 'archiSpecialization');

		if (spec != null)
		{
			var base = spec.replace(/^[a-z]+/, '');
			var common = info.common[specializationOf[base]];

			if (common != null)
			{
				var name = spec.charAt(0).toUpperCase() + spec.substring(1).replace(/([a-z])([A-Z])/g, '$1 $2');

				return [name, 'Specialization of ' + common[0] + ' (Table 14-2). ' + common[1]];
			}
		}

		return entry || null;
	}

	Sidebar.prototype.getArchimate4ElementInfo = getArchimate4ElementInfo;

	/**
	 * Minimum width of a tooltip that shows an element description.
	 */
	Sidebar.prototype.archimate4InfoWidth = 280;

	var createTooltip = Sidebar.prototype.createTooltip;

	Sidebar.prototype.createTooltip = function(elt, cells, w, h, title, showLabel, off)
	{
		var elementInfo = (this.tooltipTitles) ? getArchimate4ElementInfo(cells) : null;

		if (elementInfo != null)
		{
			// The description shows the name, so the default title is left out
			arguments[4] = null;
		}

		createTooltip.apply(this, arguments);

		if (this.tooltip == null || this.tooltipContent == null)
		{
			return;
		}

		this.tooltipContent.style.width = '100%';
		this.tooltipContent.style.marginLeft = '';

		if (this.archimate4Info != null)
		{
			this.archimate4Info.style.display = 'none';
		}

		if (elementInfo != null)
		{
			this.showArchimate4ElementInfo(elementInfo, off == null);
		}
	};

	/**
	 * Adds the description below the preview, widening the tooltip and
	 * centering the preview when needed.
	 */
	Sidebar.prototype.showArchimate4ElementInfo = function(elementInfo, fit)
	{
		if (this.archimate4Info == null)
		{
			this.archimate4Info = document.createElement('div');
			this.archimate4Info.className = 'geArchimate4ElementInfo';
			this.archimate4Info.style.position = 'absolute';
			this.archimate4Info.style.left = '8px';
			this.archimate4Info.style.right = '8px';
			this.archimate4Info.style.bottom = '8px';
			this.archimate4Info.style.paddingTop = '6px';
			this.archimate4Info.style.borderTopStyle = 'solid';
			this.archimate4Info.style.borderTopWidth = '1px';
			this.archimate4Info.style.fontSize = '12px';
			this.archimate4Info.style.lineHeight = '1.35';
			this.archimate4Info.style.textAlign = 'left';
			this.archimate4Info.style.whiteSpace = 'normal';
			this.tooltip.appendChild(this.archimate4Info);
		}

		var div = this.archimate4Info;
		div.innerText = '';
		var name = document.createElement('div');
		name.style.fontWeight = 'bold';
		name.style.marginBottom = '2px';
		mxUtils.write(name, elementInfo[0]);
		div.appendChild(name);
		mxUtils.write(div, elementInfo[1]);
		div.style.display = '';

		var width = parseFloat(this.tooltip.style.width);
		var height = parseFloat(this.tooltip.style.height);
		var newWidth = Math.max(width, this.archimate4InfoWidth);

		if (newWidth > width)
		{
			this.tooltipContent.style.width = width + 'px';
			this.tooltipContent.style.marginLeft = ((newWidth - width) / 2) + 'px';
			this.tooltip.style.width = newWidth + 'px';
		}

		this.tooltip.style.height = (height + div.offsetHeight + 8) + 'px';

		if (fit)
		{
			mxUtils.fit(this.tooltip, this.tooltipBorder);
		}
	};
})();
