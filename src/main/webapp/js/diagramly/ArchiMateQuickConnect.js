/**
 * ArchiMate Quick Connect proof of concept.
 *
 * Extends the existing hover connector arrows. When an arrow is dragged from
 * one ArchiMate 4 element to another, the created edge is immediately
 * replaced with a relation chooser. All other connector behaviour remains
 * unchanged.
 *
 * TODO: Filter the relation chooser and shape picker against the ArchiMate 4
 * relationship matrix when semantic validity checking is added.
 */
(function()
{
	// Gives time to reach the blue hover arrow before the shape picker opens
	// and possibly covers it when space on screen is limited (default 300ms)
	Editor.shapePickerHoverDelay = 1000;

	var relations = [
		{id: 'aggregation', label: 'Aggregation', style: 'html=1;startArrow=diamondThin;startFill=0;edgeStyle=orthogonalEdgeStyle;startSize=10;endArrow=none;endFill=0;'},
		{id: 'composition', label: 'Composition', style: 'html=1;startArrow=diamondThin;startFill=1;edgeStyle=orthogonalEdgeStyle;startSize=10;endArrow=none;endFill=0;'},
		{id: 'assignment', label: 'Assignment', style: 'endArrow=block;html=1;endFill=1;startArrow=oval;startFill=1;edgeStyle=orthogonalEdgeStyle;'},
		{id: 'realization', label: 'Realization', style: 'edgeStyle=orthogonalEdgeStyle;html=1;endArrow=block;endFill=0;dashed=1;dashPattern=1 4;'},
		{id: 'serving', label: 'Serving', style: 'edgeStyle=orthogonalEdgeStyle;html=1;endArrow=open;endFill=1;'},
		{id: 'accessUnspecified', label: 'Access (Unspecified)', style: 'edgeStyle=orthogonalEdgeStyle;html=1;endArrow=none;dashed=1;startFill=0;dashPattern=1 4;'},
		{id: 'access', label: 'Access (Read or Write)', style: 'edgeStyle=orthogonalEdgeStyle;html=1;endArrow=open;endFill=0;dashed=1;dashPattern=1 4;'},
		{id: 'accessReadWrite', label: 'Access (Read/Write)', style: 'edgeStyle=orthogonalEdgeStyle;html=1;endArrow=open;endFill=0;dashed=1;startArrow=open;startFill=0;dashPattern=1 4;'},
		{id: 'influence', label: 'Influence', style: 'edgeStyle=orthogonalEdgeStyle;html=1;endArrow=open;endFill=0;dashed=1;dashPattern=6 4;'},
		{id: 'association', label: 'Association', style: 'edgeStyle=orthogonalEdgeStyle;html=1;endArrow=none;'},
		{id: 'directedAssociation', label: 'Association (Directed)', style: 'edgeStyle=orthogonalEdgeStyle;html=1;endArrow=openAsync;rounded=0;endFill=0;'},
		{id: 'triggering', label: 'Triggering', style: 'edgeStyle=orthogonalEdgeStyle;html=1;endArrow=block;dashed=0;endFill=1;'},
		{id: 'flow', label: 'Flow', style: 'edgeStyle=orthogonalEdgeStyle;html=1;endArrow=block;dashed=1;endFill=1;dashPattern=6 4;'},
		{id: 'specialization', label: 'Specialization', style: 'endArrow=block;html=1;endFill=0;edgeStyle=orthogonalEdgeStyle;'}
	];

	// ArchiMate 4 Table B-1 does not allow specialization through a junction.
	// Aggregation and composition are kept because section 5.5.1 describes
	// aggregation through a junction, even though Table B-1 omits it.
	var junctionRelations = relations.filter(function(relation)
	{
		return relation.id != 'specialization';
	});

	function getCellStyleValue(graph, cell, key, defaultValue)
	{
		return mxUtils.getValue(graph.getCurrentCellStyle(cell), key, defaultValue);
	};

	function getArchimate4JunctionType(graph, cell)
	{
		if (cell == null || !graph.model.isVertex(cell))
		{
			return null;
		}

		var style = graph.getCurrentCellStyle(cell);
		var junctionType = mxUtils.getValue(style, 'archimate4Junction', null);

		if (junctionType == 'and' || junctionType == 'or')
		{
			return junctionType;
		}

		// Supports junctions created before the explicit marker was added to the
		// ArchiMate 4 palette without treating ordinary ellipses as junctions.
		if (mxUtils.getValue(style, mxConstants.STYLE_SHAPE, '') == 'ellipse' &&
			mxUtils.getValue(style, mxConstants.STYLE_VERTICAL_LABEL_POSITION, '') == 'bottom' &&
			mxUtils.getValue(style, mxConstants.STYLE_LABEL_BACKGROUNDCOLOR, '') == '#ffffff' &&
			mxUtils.getValue(style, mxConstants.STYLE_VERTICAL_ALIGN, '') == 'top')
		{
			var fillColor = mxUtils.getValue(style, mxConstants.STYLE_FILLCOLOR, '');

			return (fillColor == 'strokeColor') ? 'and' :
				(fillColor == '#ffffff') ? 'or' : null;
		}

		return null;
	};

	function isArchimate4Cell(graph, cell)
	{
		if (cell == null || !graph.model.isVertex(cell))
		{
			return false;
		}

		if (getArchimate4JunctionType(graph, cell) != null)
		{
			return false;
		}

		var style = graph.getCurrentCellStyle(cell);
		var shape = mxUtils.getValue(style, mxConstants.STYLE_SHAPE, '');
		var isMarkedArchimate4 = mxUtils.getValue(style, 'archimate4', '0') == '1';
		var fillColor = mxUtils.getValue(style, mxConstants.STYLE_FILLCOLOR, '');
		var isLegacyCompactArchimate4Symbol =
			(fillColor == '#D1BADC' &&
				(shape == 'mxgraph.basic.cloud_callout' || shape == 'ellipse')) ||
			(fillColor == '#BCD9AE' && shape == 'note');

		return shape.indexOf('mxgraph.archimate4.') === 0 || isMarkedArchimate4 ||
			isLegacyCompactArchimate4Symbol;
	};

	function getRelationById(id)
	{
		for (var i = 0; i < relations.length; i++)
		{
			if (relations[i].id == id)
			{
				return relations[i];
			}
		}

		return null;
	};

	// Letters of the relationship tables in ArchiMate 4, Appendix B.5
	// (window.archimate4RelationshipMatrix, generated by doc/archimate4-b5/build.py)
	var relationLetters = {aggregation: 'g', composition: 'g', assignment: 'i',
		realization: 'r', serving: 'v', accessUnspecified: 'a', access: 'a',
		accessReadWrite: 'a', influence: 'n', association: 'o',
		directedAssociation: 'o', triggering: 't', flow: 'f', specialization: 's'};

	var commonElementKeys = {role: 'Role', collab: 'Collaboration', path: 'Path',
		serv: 'Service', proc: 'Process', func: 'Function', event: 'Event',
		grouping: 'Grouping', location: 'Location'};

	var elementKeys = {
		common: commonElementKeys,
		motivation: {role: 'Stakeholder', driver: 'Driver', assess: 'Assessment',
			goal: 'Goal', outcome: 'Outcome', principle: 'Principle',
			requirement: 'Requirement', meaning: 'Meaning', amValue: 'Value'},
		strategy: {resource: 'Resource', capability: 'Capability',
			valueStream: 'ValueStream', course: 'CourseofAction'},
		business: {actor: 'BusinessActor', interface: 'BusinessInterface',
			passive: 'BusinessObject', product: 'Product'},
		application: {comp: 'ApplicationComponent', interface: 'ApplicationInterface',
			passive: 'DataObject'},
		technology: {node: 'Node', interface: 'TechnologyInterface', device: 'Device',
			sysSw: 'SystemSoftware', equipment: 'Equipment', facility: 'Facility',
			netw: 'CommunicationNetwork', distribution: 'DistributionNetwork',
			artifact: 'Artifact', material: 'Material'},
		implementation: {workPackage: 'WorkPackage', deliverable: 'Deliverable',
			plateau: 'Plateau'}
	};

	/**
	 * Returns the Appendix B.5 element name of an ArchiMate 4 element, or null
	 * if it is unknown. Specializations and domain-coloured Common elements map
	 * to their Common element.
	 */
	function getArchimate4ElementKey(graph, cell)
	{
		if (!isArchimate4Cell(graph, cell))
		{
			return null;
		}

		var appType = getCellStyleValue(graph, cell, 'appType', null);
		var domain = getCellStyleValue(graph, cell, 'archiDomain', null);
		var keys = elementKeys[domain];

		if (keys != null && keys[appType] != null)
		{
			return keys[appType];
		}

		return (domain != 'motivation') ? commonElementKeys[appType] || null : null;
	};

	function getElementLabel(key)
	{
		return (key == 'CourseofAction') ? 'Course of Action' :
			key.replace(/([a-z])([A-Z])/g, '$1 $2');
	};

	/**
	 * Returns 'direct', 'derived' or 'invalid' for the relation between the
	 * given element names, or null if the matrix has no entry for them.
	 */
	function getRelationValidity(sourceKey, targetKey, relation)
	{
		var matrix = window.archimate4RelationshipMatrix;
		var letters = (matrix != null && matrix[sourceKey] != null) ?
			matrix[sourceKey][targetKey] : null;
		var letter = relationLetters[relation.id];

		if (letters == null || letter == null)
		{
			return null;
		}

		return (letters.indexOf(letter.toUpperCase()) >= 0) ? 'direct' :
			(letters.indexOf(letter) >= 0) ? 'derived' : 'invalid';
	};

	// A plateau, grouping or location may aggregate a junction to state that
	// the junction belongs to it. Such an edge is not one of the relationships
	// the junction connects, so it does not define the junction's type.
	function isJunctionContainmentEdge(graph, edge)
	{
		return getCellStyleValue(graph, edge, 'archimateJunctionContainment', '0') == '1';
	};

	function isJunctionContainer(graph, cell)
	{
		var appType = getCellStyleValue(graph, cell, 'appType', null);

		return appType == 'grouping' || appType == 'plateau' || appType == 'location';
	};

	function getJunctionRelationState(graph, junction, ignoredEdge)
	{
		var relationId = getCellStyleValue(graph, junction,
			'archimateJunctionRelation', null);
		var edges = graph.model.getEdges(junction) || [];
		var hasUnmanagedEdge = false;

		if (relationId != null && getRelationById(relationId) == null)
		{
			return {status: 'invalid'};
		}

		for (var i = 0; i < edges.length; i++)
		{
			if (edges[i] != ignoredEdge && !isJunctionContainmentEdge(graph, edges[i]))
			{
				var edgeRelationId = getCellStyleValue(graph, edges[i],
					'archimateRelation', null);

				if (edgeRelationId == null || getRelationById(edgeRelationId) == null)
				{
					hasUnmanagedEdge = true;
				}
				else if (relationId == null)
				{
					relationId = edgeRelationId;
				}
				else if (relationId != edgeRelationId)
				{
					return {status: 'mixed'};
				}
			}
		}

		if (hasUnmanagedEdge)
		{
			return {status: 'unmanaged'};
		}

		return (relationId != null) ? {status: 'known', relation: getRelationById(relationId)} :
			{status: 'empty'};
	};

	function applyArchiMateRelation(graph, edge, relation, junctions)
	{
		if (!graph.model.contains(edge))
		{
			return;
		}

		graph.model.beginUpdate();
		try
		{
			graph.model.setStyle(edge, relation.style + 'archimateRelation=' + relation.id + ';');

			for (var i = 0; i < junctions.length; i++)
			{
				if (graph.model.contains(junctions[i]))
				{
					graph.model.setStyle(junctions[i], mxUtils.setStyle(
						graph.model.getStyle(junctions[i]), 'archimateJunctionRelation', relation.id));
				}
			}

			if (relation.value != null)
			{
				graph.cellLabelChanged(edge, relation.value, false);
			}
		}
		finally
		{
			graph.model.endUpdate();
		}

		graph.setSelectionCell(edge);
	};

	function applyJunctionContainment(graph, edge)
	{
		if (graph.model.contains(edge))
		{
			graph.model.setStyle(edge, getRelationById('aggregation').style +
				'archimateRelation=aggregation;archimateJunctionContainment=1;');
			graph.setSelectionCell(edge);
		}
	};

	function rejectJunctionEdge(ui, graph, edge, message)
	{
		if (graph.model.contains(edge))
		{
			graph.removeCells([edge]);
		}

		ui.showError('Junction-relasjon', message, 'OK');
	};

	function getJunctionStateMessage(state)
	{
		return (state.status == 'mixed') ?
			'Junctionen har flere relasjonstyper. Rydd opp i junctionen før du legger til en ny relasjon.' :
			'Junctionen har relasjoner som ikke er opprettet av ArchiMate hurtigkobling. Velg eller merk relasjonstypen manuelt før du fortsetter.';
	};

	function getRelationChoices(graph, edge, relationList, junctions)
	{
		var choices = [];

		for (var i = 0; i < relationList.length; i++)
		{
			(function(relation)
			{
				choices.push({label: relation.label, apply: function()
				{
					applyArchiMateRelation(graph, edge, relation, junctions);
				}});
			})(relationList[i]);
		}

		return choices;
	};

	function reverseEdge(graph, edge)
	{
		var source = graph.model.getTerminal(edge, true);
		var target = graph.model.getTerminal(edge, false);
		graph.model.setTerminal(edge, target, true);
		graph.model.setTerminal(edge, source, false);
	};

	/**
	 * Returns the choices from sourceKey to targetKey that Appendix B.5
	 * permits, marking derived relationships. Choosing a reversed choice also
	 * reverses the edge. Undirected Association is left out of reversed
	 * choices, since it means the same in both directions.
	 */
	function getDirectedRelationChoices(graph, edge, sourceKey, targetKey, reversed)
	{
		var choices = [];

		for (var i = 0; i < relations.length; i++)
		{
			(function(relation)
			{
				var validity = getRelationValidity(sourceKey, targetKey, relation);

				if (validity != 'invalid' && !(reversed && relation.id == 'association'))
				{
					choices.push({label: relation.label + ((validity == 'derived') ?
						' (utledet)' : ''), apply: function()
					{
						graph.model.beginUpdate();
						try
						{
							if (reversed)
							{
								reverseEdge(graph, edge);
							}

							applyArchiMateRelation(graph, edge, relation, []);
						}
						finally
						{
							graph.model.endUpdate();
						}
					}});
				}
			})(relations[i]);
		}

		return choices;
	};

	/**
	 * Returns the choices for a relationship between two elements as groups,
	 * one for each direction, so that a valid relationship is found whichever
	 * element the connection was started from. All relationships are offered
	 * in one group if an element type is unknown.
	 */
	function getElementRelationGroups(graph, edge, source, target)
	{
		var sourceKey = getArchimate4ElementKey(graph, source);
		var targetKey = getArchimate4ElementKey(graph, target);

		if (sourceKey == null || targetKey == null || window.archimate4RelationshipMatrix == null)
		{
			return [{choices: getRelationChoices(graph, edge, relations, [])}];
		}

		var sourceLabel = getElementLabel(sourceKey);
		var targetLabel = getElementLabel(targetKey);

		return [{title: sourceLabel + ' → ' + targetLabel,
				choices: getDirectedRelationChoices(graph, edge, sourceKey, targetKey, false)},
			{title: targetLabel + ' → ' + sourceLabel + ' (snur pilen)',
				choices: getDirectedRelationChoices(graph, edge, targetKey, sourceKey, true)}];
	};

	/**
	 * Adds the elements on the other side of the given junction to result,
	 * following contiguous junctions. Outgoing follows edges whose source is
	 * the junction, otherwise edges whose target is the junction.
	 */
	function collectJunctionElements(graph, junction, outgoing, ignoredEdge, visited, result)
	{
		var edges = graph.model.getEdges(junction) || [];
		visited.push(junction);

		for (var i = 0; i < edges.length; i++)
		{
			if (edges[i] != ignoredEdge && !isJunctionContainmentEdge(graph, edges[i]))
			{
				var src = graph.model.getTerminal(edges[i], true);
				var trg = graph.model.getTerminal(edges[i], false);
				var other = (outgoing && src == junction) ? trg :
					(!outgoing && trg == junction) ? src : null;

				if (other == null)
				{
					continue;
				}
				else if (getArchimate4JunctionType(graph, other) != null)
				{
					if (visited.indexOf(other) < 0)
					{
						collectJunctionElements(graph, other, outgoing, ignoredEdge, visited, result);
					}
				}
				else if (result.indexOf(other) < 0)
				{
					result.push(other);
				}
			}
		}
	};

	/**
	 * Returns a message if the relation through the junction is not permitted
	 * between the element and an element on the other side (Appendix B.5).
	 */
	function getJunctionRelationConflict(graph, edge, junction, element, elementIsSource, relation)
	{
		var key = getArchimate4ElementKey(graph, element);
		var others = [];

		if (key == null)
		{
			return null;
		}

		collectJunctionElements(graph, junction, elementIsSource, edge, [], others);

		for (var i = 0; i < others.length; i++)
		{
			var otherKey = getArchimate4ElementKey(graph, others[i]);

			if (otherKey != null)
			{
				var sourceKey = (elementIsSource) ? key : otherKey;
				var targetKey = (elementIsSource) ? otherKey : key;

				if (getRelationValidity(sourceKey, targetKey, relation) == 'invalid')
				{
					return relation.label + ' er ikke tillatt fra ' + getElementLabel(sourceKey) +
						' til ' + getElementLabel(targetKey) + ' (ArchiMate 4, Appendix B.5).';
				}
			}
		}

		return null;
	};

	// Contiguous junctions are allowed (ArchiMate 4, section 5.5.1), provided
	// all their relationships have the same type.
	function connectJunctions(ui, graph, edge, first, second)
	{
		var states = [getJunctionRelationState(graph, first, edge),
			getJunctionRelationState(graph, second, edge)];
		var relation = null;

		for (var i = 0; i < states.length; i++)
		{
			if (states[i].status == 'known')
			{
				if (relation != null && relation != states[i].relation)
				{
					rejectJunctionEdge(ui, graph, edge,
						'Junctionene har ulike relasjonstyper og kan ikke kobles sammen.');

					return;
				}

				relation = states[i].relation;
			}
			else if (states[i].status != 'empty')
			{
				rejectJunctionEdge(ui, graph, edge, getJunctionStateMessage(states[i]));

				return;
			}
		}

		if (relation != null)
		{
			applyArchiMateRelation(graph, edge, relation, [first, second]);
		}
		else
		{
			ui.showArchiMateQuickConnectDialog(edge,
				getRelationChoices(graph, edge, junctionRelations, [first, second]), true);
		}
	};

	function connectJunctionAndElement(ui, graph, edge, junction, element, elementIsSource)
	{
		var state = getJunctionRelationState(graph, junction, edge);
		var canContain = elementIsSource && isJunctionContainer(graph, element);
		var choices = [];

		if (state.status == 'known')
		{
			var conflict = getJunctionRelationConflict(graph, edge, junction,
				element, elementIsSource, state.relation);

			if (!canContain)
			{
				if (conflict != null)
				{
					rejectJunctionEdge(ui, graph, edge, conflict);
				}
				else
				{
					applyArchiMateRelation(graph, edge, state.relation, [junction]);
				}

				return;
			}

			if (conflict == null)
			{
				choices = getRelationChoices(graph, edge, [state.relation], [junction]);
			}
		}
		else if (state.status == 'empty')
		{
			choices = getRelationChoices(graph, edge, junctionRelations, [junction]);
		}
		else if (!canContain)
		{
			rejectJunctionEdge(ui, graph, edge, getJunctionStateMessage(state));

			return;
		}

		// A plateau, grouping or location may aggregate the junction itself
		// (ArchiMate 4, section 5.5.1 and B.6) without joining its relationships.
		if (canContain)
		{
			choices.push({label: 'Aggregation (junctionen tilhører elementet)', apply: function()
			{
				applyJunctionContainment(graph, edge);
			}});
		}

		ui.showArchiMateQuickConnectDialog(edge, choices, true);
	};

	function handleArchiMateConnection(ui, graph, source, target, edge)
	{
		if (edge == null || source == null || target == null || !graph.model.contains(edge))
		{
			return;
		}

		var sourceJunction = getArchimate4JunctionType(graph, source);
		var targetJunction = getArchimate4JunctionType(graph, target);

		if (sourceJunction != null && targetJunction != null)
		{
			connectJunctions(ui, graph, edge, source, target);
		}
		else if (sourceJunction != null || targetJunction != null)
		{
			var junction = (sourceJunction != null) ? source : target;
			var element = (sourceJunction != null) ? target : source;

			if (isArchimate4Cell(graph, element))
			{
				connectJunctionAndElement(ui, graph, edge, junction, element,
					targetJunction != null);
			}
		}
		else if (isArchimate4Cell(graph, source) && isArchimate4Cell(graph, target))
		{
			var groups = getElementRelationGroups(graph, edge, source, target);
			ui.showArchiMateQuickConnectDialog(edge, groups, false, (groups.length > 1) ?
				'Viser relasjonene ArchiMate 4 tillater i hver retning (Appendix B.5). ' +
				'«Utledet» betyr at relasjonen er en forkortelse av en kjede av andre ' +
				'relasjoner. Spesifikasjonen skiller ikke mellom sikre og potensielle ' +
				'utledninger, så sjekk at kjeden finnes i modellen.' : null);
		}
	};

	function hasJunctionRelationEdges(graph, junction)
	{
		var edges = graph.model.getEdges(junction) || [];

		for (var i = 0; i < edges.length; i++)
		{
			if (!isJunctionContainmentEdge(graph, edges[i]))
			{
				return true;
			}
		}

		return false;
	};

	function ArchiMateQuickConnectHoverIcons(editorUi)
	{
		this.editorUi = editorUi;
		HoverIcons.call(this, editorUi.editor.graph);
	};

	mxUtils.extend(ArchiMateQuickConnectHoverIcons, HoverIcons);

	ArchiMateQuickConnectHoverIcons.prototype.drag = function(evt, x, y)
	{
		this.graph.archiMateQuickConnectSource = (this.currentState != null) ? this.currentState.cell : null;
		HoverIcons.prototype.drag.apply(this, arguments);
	};

	ArchiMateQuickConnectHoverIcons.prototype.init = function()
	{
		HoverIcons.prototype.init.apply(this, arguments);

		this.graph.connectionHandler.addListener(mxEvent.CONNECT, mxUtils.bind(this, function(sender, evt)
		{
			var edge = evt.getProperty('cell');
			var source = this.graph.archiMateQuickConnectSource;
			var target = evt.getProperty('terminal');

			this.graph.archiMateQuickConnectSource = null;

			window.setTimeout(mxUtils.bind(this, function()
			{
				handleArchiMateConnection(this.editorUi, this.graph, source, target, edge);
			}), 0);
		}));

		this.graph.addListener(mxEvent.CELLS_REMOVED, mxUtils.bind(this, function(sender, evt)
		{
			var cells = evt.getProperty('cells') || [];
			var junctions = [];

			for (var i = 0; i < cells.length; i++)
			{
				if (this.graph.model.isEdge(cells[i]))
				{
					var terminals = [this.graph.model.getTerminal(cells[i], true),
						this.graph.model.getTerminal(cells[i], false)];

					for (var j = 0; j < terminals.length; j++)
					{
						if (getArchimate4JunctionType(this.graph, terminals[j]) != null &&
							junctions.indexOf(terminals[j]) < 0)
						{
							junctions.push(terminals[j]);
						}
					}
				}
			}

			for (var i = 0; i < junctions.length; i++)
			{
				if (this.graph.model.contains(junctions[i]) &&
					!hasJunctionRelationEdges(this.graph, junctions[i]))
				{
					this.graph.model.setStyle(junctions[i], mxUtils.setStyle(
						this.graph.model.getStyle(junctions[i]), 'archimateJunctionRelation', null));
				}
			}
		}));

		this.graph.connectionHandler.addListener(mxEvent.RESET, mxUtils.bind(this, function()
		{
			this.graph.archiMateQuickConnectSource = null;
		}));
	};

	EditorUi.prototype.showArchiMateQuickConnectDialog = function(edge, choices, junction, note)
	{
		if (edge == null || !this.editor.graph.model.contains(edge))
		{
			return;
		}

		var graph = this.editor.graph;
		var container = document.createElement('div');
		container.style.padding = '16px';
		container.style.maxWidth = '380px';

		var title = document.createElement('div');
		mxUtils.write(title, 'Velg ArchiMate-relasjon');
		title.style.fontSize = '16px';
		title.style.fontWeight = 'bold';
		title.style.marginBottom = '8px';
		container.appendChild(title);

		var description = document.createElement('div');
		mxUtils.write(description, junction ?
			'Relasjonstypen brukes automatisk for videre koblinger til denne junctionen.' :
			'Relasjonen lagres som en vanlig draw.io-connector.');

		if (note != null)
		{
			mxUtils.br(description);
			mxUtils.write(description, note);
		}

		description.style.marginBottom = '12px';
		description.style.color = '#666';
		container.appendChild(description);

		var relationList = document.createElement('div');
		relationList.style.display = 'grid';
		relationList.style.gridTemplateColumns = 'repeat(2, minmax(0, 1fr))';
		relationList.style.gap = '6px';
		relationList.style.maxHeight = '420px';
		relationList.style.overflowY = 'auto';
		container.appendChild(relationList);

		// Choices may be given as groups with a title, such as one per direction
		var groups = (choices.length > 0 && choices[0].choices != null) ?
			choices : [{choices: choices}];

		for (var i = 0; i < groups.length; i++)
		{
			if (groups[i].title != null)
			{
				var heading = document.createElement('div');
				mxUtils.write(heading, groups[i].title);
				heading.style.gridColumn = '1 / -1';
				heading.style.fontWeight = 'bold';
				heading.style.marginTop = (i > 0) ? '8px' : '0px';
				relationList.appendChild(heading);
			}

			for (var j = 0; j < groups[i].choices.length; j++)
			{
				(mxUtils.bind(this, function(choice)
				{
					var button = mxUtils.button(choice.label, mxUtils.bind(this, function()
					{
						choice.apply();
						this.hideDialog();
					}));
					button.style.width = '100%';
					button.style.textAlign = 'left';
					relationList.appendChild(button);
				}))(groups[i].choices[j]);
			}
		}

		var footer = document.createElement('div');
		footer.style.marginTop = '14px';
		footer.style.textAlign = 'right';
		var cancel = mxUtils.button(mxResources.get('cancel'), mxUtils.bind(this, function()
		{
			if (graph.model.contains(edge))
			{
				graph.removeCells([edge]);
			}

			this.hideDialog();
		}));
		footer.appendChild(cancel);
		container.appendChild(footer);

		this.showDialog(container, 420, null, true, false);
	};

	function getArchimate4ElementStyle(domain, fillColor, appType, archiType)
	{
		var style = 'html=1;outlineConnect=0;whiteSpace=wrap;fillColor=' + fillColor +
			';shape=mxgraph.archimate4.element;appType=' + appType + ';';

		if (archiType != null)
		{
			style += 'archiType=' + archiType + ';';
		}

		return style + 'archiDomain=' + domain + ';';
	};

	// This is the semantic ArchiMate 4 element set. Common elements occur once,
	// in the Common Domain colour, as in the examples of the specification.
	// Domain variants such as Business Role are specializations (Table 14-2)
	// and are offered in their own sidebar palette. Relationships and Grouping
	// are excluded. The two junctions are included because their first
	// connected relationship defines their type.
	var archimate4ShapePickerEntries = [
		{label: 'Role', common: true, appType: 'role', archiType: 'square'},
		{label: 'Collaboration', common: true, appType: 'collab', archiType: 'square'},
		{label: 'Path', common: true, appType: 'path', archiType: 'square'},
		{label: 'Service', common: true, appType: 'serv', archiType: 'rounded'},
		{label: 'Process', common: true, appType: 'proc', archiType: 'rounded'},
		{label: 'Function', common: true, appType: 'func', archiType: 'rounded'},
		{label: 'Event', common: true, appType: 'event', archiType: 'rounded'},
		{label: 'Location', common: true, appType: 'location', archiType: 'square'},

		{label: 'Stakeholder', style: getArchimate4ElementStyle('motivation', '#D1BADC', 'role', 'oct')},
		{label: 'Driver', style: getArchimate4ElementStyle('motivation', '#D1BADC', 'driver', 'oct')},
		{label: 'Assessment', style: getArchimate4ElementStyle('motivation', '#D1BADC', 'assess', 'oct')},
		{label: 'Goal', style: getArchimate4ElementStyle('motivation', '#D1BADC', 'goal', 'oct')},
		{label: 'Outcome', style: getArchimate4ElementStyle('motivation', '#D1BADC', 'outcome', 'oct')},
		{label: 'Principle', style: getArchimate4ElementStyle('motivation', '#D1BADC', 'principle', 'oct')},
		{label: 'Requirement', style: getArchimate4ElementStyle('motivation', '#D1BADC', 'requirement', 'oct')},
		{label: 'Meaning', style: getArchimate4ElementStyle('motivation', '#D1BADC', 'meaning', 'oct')},
		{label: 'Value', style: getArchimate4ElementStyle('motivation', '#D1BADC', 'amValue', 'oct')},

		{label: 'Resource', style: getArchimate4ElementStyle('strategy', '#EFBD5D', 'resource', 'square')},
		{label: 'Capability', style: getArchimate4ElementStyle('strategy', '#EFBD5D', 'capability', 'rounded')},
		{label: 'Value Stream', style: getArchimate4ElementStyle('strategy', '#EFBD5D', 'valueStream', 'rounded')},
		{label: 'Course of Action', style: getArchimate4ElementStyle('strategy', '#EFBD5D', 'course', 'rounded')},

		{label: 'Business Actor', style: getArchimate4ElementStyle('business', '#EDD779', 'actor', 'square')},
		{label: 'Business Interface', style: getArchimate4ElementStyle('business', '#EDD779', 'interface', 'square')},
		{label: 'Business Object', style: getArchimate4ElementStyle('business', '#EDD779', 'passive', 'square')},
		{label: 'Product', style: getArchimate4ElementStyle('business', '#EDD779', 'product', 'square')},

		{label: 'Application Component', style: getArchimate4ElementStyle('application', '#B0D0D9', 'comp', 'square')},
		{label: 'Application Interface', style: getArchimate4ElementStyle('application', '#B0D0D9', 'interface', 'square')},
		{label: 'Data Object', style: getArchimate4ElementStyle('application', '#B0D0D9', 'passive', 'square')},

		{label: 'Node', style: getArchimate4ElementStyle('technology', '#BCD9AE', 'node', 'square')},
		{label: 'Technology Interface', style: getArchimate4ElementStyle('technology', '#BCD9AE', 'interface', 'square')},
		{label: 'Device', style: getArchimate4ElementStyle('technology', '#BCD9AE', 'device', null)},
		{label: 'System Software', style: getArchimate4ElementStyle('technology', '#BCD9AE', 'sysSw', 'square')},
		{label: 'Equipment', style: getArchimate4ElementStyle('technology', '#BCD9AE', 'equipment', 'square')},
		{label: 'Facility', style: getArchimate4ElementStyle('technology', '#BCD9AE', 'facility', 'square')},
		{label: 'Communication Network', style: getArchimate4ElementStyle('technology', '#BCD9AE', 'netw', 'square')},
		{label: 'Distribution Network', style: getArchimate4ElementStyle('technology', '#BCD9AE', 'distribution', 'square')},
		{label: 'Artifact', style: getArchimate4ElementStyle('technology', '#BCD9AE', 'artifact', 'square')},
		{label: 'Material', style: getArchimate4ElementStyle('technology', '#BCD9AE', 'material', 'square')},

		{label: 'Work Package', style: getArchimate4ElementStyle('implementation', '#F1BBB7', 'workPackage', 'rounded')},
		{label: 'Deliverable', style: getArchimate4ElementStyle('implementation', '#F1BBB7', 'deliverable', null)},
		{label: 'Plateau', style: getArchimate4ElementStyle('implementation', '#F1BBB7', 'plateau', null)},

		{label: 'And Junction', junction: true, value: '', width: 30, height: 30,
			style: 'archimate4Junction=and;ellipse;html=1;verticalLabelPosition=bottom;labelBackgroundColor=#ffffff;verticalAlign=top;fillColor=strokeColor;'},
		{label: 'Or Junction', junction: true, value: '', width: 30, height: 30,
			style: 'archimate4Junction=or;ellipse;html=1;verticalLabelPosition=bottom;labelBackgroundColor=#ffffff;verticalAlign=top;fillColor=#ffffff;'}
	];

	function getArchimate4ShapePickerCells(graph, source)
	{
		var cells = [];

		for (var i = 0; i < archimate4ShapePickerEntries.length; i++)
		{
			var entry = archimate4ShapePickerEntries[i];
			var style = entry.common ? getArchimate4ElementStyle('common', '#E5DFD3',
				entry.appType, entry.archiType) : entry.style;
			var value = (entry.value != null) ? entry.value : entry.label;
			var cell = graph.createVertex(null, null, value, 0, 0, entry.width || 150,
				entry.height || 75, style, false);
			cell.shapePickerKeepStyle = true;
			cell.archimate4ShapePicker = true;
			cells.push(cell);
		}

		return cells;
	};

	var getCellsForShapePicker = EditorUi.prototype.getCellsForShapePicker;

	EditorUi.prototype.getCellsForShapePicker = function(cell, hovering, showEdges)
	{
		var graph = this.editor.graph;
		var isJunction = getArchimate4JunctionType(graph, cell) != null;

		if (isArchimate4Cell(graph, cell) || isJunction)
		{
			// Junctions are offered from junctions too, since contiguous
			// junctions are allowed (ArchiMate 4, section 5.5.1)
			return getArchimate4ShapePickerCells(graph, cell);
		}

		return getCellsForShapePicker.apply(this, arguments);
	};

	// The normal Shape Picker flow creates an edge directly through
	// graph.connectVertex, not through mxConnectionHandler. Observe that new
	// edge and then reuse the existing ArchiMate relation chooser.
	var showShapePicker = EditorUi.prototype.showShapePicker;

	EditorUi.prototype.showShapePicker = function(x, y, source, callback, direction,
		hovering, getInsertLocationFn, showEdges, startEditing, cells, connectEdge)
	{
		var graph = this.editor.graph;

		if (callback != null && (isArchimate4Cell(graph, source) ||
			getArchimate4JunctionType(graph, source) != null))
		{
			var ui = this;
			var originalCallback = callback;
			callback = function(target)
			{
				var insertedEdge = null;
				var listener = function(sender, evt)
				{
					var inserted = evt.getProperty('cells') || [];

					for (var i = 0; i < inserted.length; i++)
					{
						var cell = inserted[i];

						if (graph.model.isEdge(cell) &&
							graph.model.getTerminal(cell, true) == source &&
							graph.model.getTerminal(cell, false) == target)
						{
							insertedEdge = cell;
						}
					}
				};

				graph.addListener('cellsInserted', listener);

				try
				{
					originalCallback(target);
				}
				finally
				{
					graph.removeListener(listener);
				}

				if (insertedEdge != null)
				{
					window.setTimeout(function()
					{
						if (graph.model.contains(insertedEdge))
						{
							handleArchiMateConnection(ui, graph, source, target, insertedEdge);
						}
					}, 0);
				}
			};
		}

		return showShapePicker.call(this, x, y, source, callback, direction, hovering,
			getInsertLocationFn, showEdges, startEditing, cells, connectEdge);
	};

	// Standard hover pickers are deliberately limited to four entries and one
	// column for east/west arrows. For this trial, the ArchiMate picker is a
	// four-column grid containing every element template.
	var createShapePicker = EditorUi.prototype.createShapePicker;

	EditorUi.prototype.createShapePicker = function(x, y, source, callback, direction,
		afterClick, cells, hovering)
	{
		var isArchimate4Picker = hovering && cells != null && cells.length > 0 &&
			cells[0].archimate4ShapePicker === true;

		if (isArchimate4Picker)
		{
			arguments[7] = false;
		}

		var div = createShapePicker.apply(this, arguments);

		if (div != null && isArchimate4Picker)
		{
			div.archimate4ShapePicker = true;
			mxUtils.setPrefixedStyle(div.style, 'transform', '');
		}

		return div;
	};

	var centerShapePicker = EditorUi.prototype.centerShapePicker;

	EditorUi.prototype.centerShapePicker = function(div, rect, x, y, dir)
	{
		if (div == null || !div.archimate4ShapePicker)
		{
			return centerShapePicker.apply(this, arguments);
		}

		var pos = placeArchimate4ShapePicker(this.editor.graph.container,
			div.getBoundingClientRect(), rect, x, y, dir);
		div.style.left = pos.x + 'px';
		div.style.top = pos.y + 'px';
	};

	// The picker grid is large, so clamping it into the visible area could
	// move it on top of the hovered arrow. Tries the arrow direction first,
	// then the perpendicular sides, then the opposite side, and uses the
	// first position that leaves the arrow uncovered.
	function placeArchimate4ShapePicker(container, pickerRect, arrowRect, ax, ay, dir)
	{
		var gap = 6;
		var opposite = {};
		opposite[mxConstants.DIRECTION_NORTH] = mxConstants.DIRECTION_SOUTH;
		opposite[mxConstants.DIRECTION_SOUTH] = mxConstants.DIRECTION_NORTH;
		opposite[mxConstants.DIRECTION_EAST] = mxConstants.DIRECTION_WEST;
		opposite[mxConstants.DIRECTION_WEST] = mxConstants.DIRECTION_EAST;
		var vertical = dir == mxConstants.DIRECTION_NORTH || dir == mxConstants.DIRECTION_SOUTH;
		var candidates = [dir].concat(vertical ?
			[mxConstants.DIRECTION_EAST, mxConstants.DIRECTION_WEST] :
			[mxConstants.DIRECTION_NORTH, mxConstants.DIRECTION_SOUTH], [opposite[dir]]);

		var minX = container.scrollLeft + 22;
		var minY = container.scrollTop + 22;
		var maxX = Math.max(minX, container.scrollLeft + container.offsetWidth - pickerRect.width - 22);
		var maxY = Math.max(minY, container.scrollTop + container.offsetHeight - pickerRect.height - 22);
		var first = null;

		for (var i = 0; i < candidates.length; i++)
		{
			var x = ax;
			var y = ay;
			var d = candidates[i];

			if (d == mxConstants.DIRECTION_NORTH || d == mxConstants.DIRECTION_SOUTH)
			{
				x -= pickerRect.width / 2 - arrowRect.width / 2;
				y = (d == mxConstants.DIRECTION_NORTH) ? y - pickerRect.height - gap :
					y + arrowRect.height + gap;
			}
			else
			{
				y -= pickerRect.height / 2 - arrowRect.height / 2;
				x = (d == mxConstants.DIRECTION_WEST) ? x - pickerRect.width - gap :
					x + arrowRect.width + gap;
			}

			x = Math.max(minX, Math.min(x, maxX));
			y = Math.max(minY, Math.min(y, maxY));

			var covers = x < ax + arrowRect.width && x + pickerRect.width > ax &&
				y < ay + arrowRect.height && y + pickerRect.height > ay;

			if (!covers)
			{
				return {x: x, y: y};
			}

			first = first || {x: x, y: y};
		}

		return first;
	};

	EditorUi.prototype.createHoverIcons = function()
	{
		return new ArchiMateQuickConnectHoverIcons(this);
	};
})();
